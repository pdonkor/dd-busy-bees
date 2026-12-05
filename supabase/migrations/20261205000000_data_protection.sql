-- Data protection (Ghana's Data Protection Act, 2012, Act 843):
--   * a record of each consent a parent gives, with the version of the privacy notice they saw;
--   * parents must agree to the school holding their child's health details (special personal data);
--   * retention: old enquiries, SMS logs and PIN attempts are deleted automatically, and the
--     owner can clear the health details, contacts and photos of a child who has left.
-- See docs/DATA-PROTECTION.md for the retention schedule.

-- Which privacy notice an enquirer agreed to on the public form.
alter table public.enquiries
  add column privacy_notice_version text check (char_length(privacy_notice_version) <= 20);

alter table public.children
  -- Parent agreed the school may hold the child's health details (allergies, medical notes, doctor).
  add column health_consent boolean not null default false,
  -- Set when the owner clears a departed child's health details, contacts and photos.
  add column details_cleared_at timestamptz;

-- Consent records ----------------------------------------------------------------------
-- Append-only: written by submit_enrolment, never edited, so the school can show what a
-- parent agreed to and when.

create table public.consent_records (
  id bigint generated always as identity primary key,
  school_id uuid not null references public.schools (id),
  child_id uuid not null references public.children (id) on delete cascade,
  given_by uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('privacy_notice', 'health_data', 'photos', 'outings')),
  granted boolean not null,
  notice_version text not null check (char_length(notice_version) <= 20),
  at timestamptz not null default now()
);
create index on public.consent_records (child_id, kind, at desc);
create index on public.consent_records (school_id, at desc);

alter table public.consent_records enable row level security;
create policy "admins read consent records" on public.consent_records
  for select to authenticated using (private.is_admin(school_id));
create policy "parents read their children's consent records" on public.consent_records
  for select to authenticated using (private.is_guardian_of(child_id));
revoke insert, update, delete, truncate on public.consent_records from anon, authenticated;

-- Enrolment form: now records consent ---------------------------------------------------

drop function public.submit_enrolment(uuid, text, text, text, text, boolean, boolean);

create function public.submit_enrolment(
  target_child uuid,
  p_allergies text,
  p_medical_notes text,
  p_doctor_name text,
  p_doctor_phone text,
  p_photo_consent boolean,
  p_outings_consent boolean,
  p_health_consent boolean,
  p_notice_version text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  before public.children;
  version text := left(trim(coalesce(p_notice_version, '')), 20);
begin
  if not private.is_guardian_of(target_child) then
    raise exception 'not your child';
  end if;
  if version = '' then
    raise exception 'privacy notice version required';
  end if;
  if not coalesce(p_health_consent, false) then
    raise exception 'health consent required';
  end if;

  select * into before from public.children where id = target_child for update;

  update public.children set
    allergies = nullif(left(trim(p_allergies), 2000), ''),
    medical_notes = nullif(left(trim(p_medical_notes), 2000), ''),
    doctor_name = nullif(left(trim(p_doctor_name), 120), ''),
    doctor_phone = nullif(left(trim(p_doctor_phone), 30), ''),
    photo_consent = coalesce(p_photo_consent, false),
    outings_consent = coalesce(p_outings_consent, false),
    health_consent = true,
    enrolment_submitted_at = now()
  where id = target_child;

  -- Record the privacy notice and health consent the first time, or when the notice
  -- changed; photo and outing choices whenever they change.
  insert into public.consent_records (school_id, child_id, given_by, kind, granted, notice_version)
  select before.school_id, target_child, auth.uid(), k.kind, k.granted, version
  from (values
    ('privacy_notice', true, before.enrolment_submitted_at is null or not exists (
      select 1 from public.consent_records r
      where r.child_id = target_child and r.kind = 'privacy_notice' and r.notice_version = version)),
    ('health_data', true, not before.health_consent),
    ('photos', coalesce(p_photo_consent, false),
      before.enrolment_submitted_at is null or before.photo_consent <> coalesce(p_photo_consent, false)),
    ('outings', coalesce(p_outings_consent, false),
      before.enrolment_submitted_at is null or before.outings_consent <> coalesce(p_outings_consent, false))
  ) as k (kind, granted, changed)
  where k.changed;
end;
$$;
revoke execute on function public.submit_enrolment(uuid, text, text, text, text, boolean, boolean, boolean, text) from anon, public;
grant execute on function public.submit_enrolment(uuid, text, text, text, text, boolean, boolean, boolean, text) to authenticated;

-- Clearing a departed child's details -------------------------------------------------------

/**
 * Owner only. For a child who has left: removes health details, emergency contacts, extra
 * pick-up people and photos where every child tagged has also been cleared, and strips the
 * same details from the audit log. Keeps the name, attendance, reports and fee records,
 * which the school must keep longer. Returns the storage paths of photos to delete.
 */
create function public.clear_left_child_details(target_child uuid)
returns text[]
language plpgsql security definer set search_path = ''
as $$
declare
  kid public.children;
  paths text[];
  health_keys text[] := array['allergies', 'medical_notes', 'doctor_name', 'doctor_phone'];
begin
  select * into kid from public.children where id = target_child for update;
  if kid.id is null or not private.is_owner(kid.school_id) then
    raise exception 'not allowed';
  end if;
  if kid.status <> 'left' then
    raise exception 'child has not left';
  end if;

  update public.children set
    allergies = null, medical_notes = null, doctor_name = null, doctor_phone = null,
    details_cleared_at = now()
  where id = target_child;

  delete from public.emergency_contacts where child_id = target_child;

  select coalesce(array_agg(p.photo_path), '{}') into paths
  from public.authorised_pickups p where p.child_id = target_child and p.photo_path is not null;
  delete from public.authorised_pickups where child_id = target_child;

  -- Photos: only those where no tagged child is still on the school's books.
  with gone as (
    delete from public.media m
    where m.log_id in (
      select ac.log_id from public.activity_children ac where ac.child_id = target_child
    )
    and not exists (
      select 1 from public.activity_children ac
      join public.children c on c.id = ac.child_id
      where ac.log_id = m.log_id and c.details_cleared_at is null
    )
    returning m.path, m.thumb_path
  )
  select paths || coalesce(array_agg(x), '{}') into paths
  from gone, lateral unnest(array[gone.path, gone.thumb_path]) as x;

  -- The audit log keeps copies of every change; take the cleared details out of it too.
  update public.audit_log set
    old_data = case when old_data is null then null else old_data - health_keys end,
    new_data = case when new_data is null then null else new_data - health_keys end
  where table_name = 'children' and record_id = target_child::text;
  update public.audit_log set
    old_data = case when old_data is null then null else '{"redacted": true}'::jsonb end,
    new_data = case when new_data is null then null else '{"redacted": true}'::jsonb end
  where table_name in ('emergency_contacts', 'authorised_pickups')
    and target_child::text in (old_data ->> 'child_id', new_data ->> 'child_id');

  return paths;
end;
$$;
revoke execute on function public.clear_left_child_details(uuid) from anon, public;
grant execute on function public.clear_left_child_details(uuid) to authenticated;

-- Automatic retention (run daily by the server) ------------------------------------------

/**
 * Deletes what the school no longer needs (see docs/DATA-PROTECTION.md):
 *  - enquiries untouched for 12 months, unless the child is still enrolled;
 *  - the SMS log after 12 months;
 *  - failed pick-up PIN attempts after 90 days;
 *  - audit log entries after 7 years.
 * Audit copies of deleted enquiries go too, so the details are really gone.
 */
create function public.run_retention()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  enquiry_ids text[];
  sms int;
  pins int;
  audits int;
begin
  with gone as (
    delete from public.enquiries e
    where e.updated_at < now() - interval '12 months'
      and (e.child_id is null or exists (
        select 1 from public.children c where c.id = e.child_id and c.status = 'left'))
    returning e.id::text
  )
  select coalesce(array_agg(id), '{}') into enquiry_ids from gone;
  delete from public.audit_log where table_name = 'enquiries' and record_id = any (enquiry_ids);

  delete from public.sms_log where sent_at < now() - interval '12 months';
  get diagnostics sms = row_count;
  delete from public.pickup_pin_attempts where date < current_date - 90;
  get diagnostics pins = row_count;
  delete from public.audit_log where at < now() - interval '7 years';
  get diagnostics audits = row_count;

  return jsonb_build_object(
    'enquiries', cardinality(enquiry_ids), 'sms_log', sms, 'pin_attempts', pins, 'audit_log', audits);
end;
$$;
revoke execute on function public.run_retention() from anon, public, authenticated;
grant execute on function public.run_retention() to service_role;

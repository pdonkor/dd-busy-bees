import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/form-status";
import { Card, Empty, PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { formatDay, today } from "@/lib/dates";
import { PRIVACY_NOTICE_VERSION } from "@/lib/privacy";
import { createClient } from "@/lib/supabase/server";
import { clearLeftChild } from "./actions";

/** Children who left this long ago should have their sensitive details cleared. */
const CLEAR_AFTER_MONTHS = 12;

function monthsAgo(months: number): string {
  const d = new Date(`${today()}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

export default async function DataProtectionPage() {
  const user = await requireRole("owner", "admin");
  const supabase = await createClient();
  const [{ data: active }, { data: left }, { data: latestNotice }] = await Promise.all([
    supabase
      .from("children")
      .select("id, first_name, last_name, enrolment_submitted_at, health_consent, photo_consent")
      .eq("status", "active")
      .order("first_name"),
    supabase
      .from("children")
      .select("id, first_name, last_name, left_date, details_cleared_at")
      .eq("status", "left")
      .is("details_cleared_at", null)
      .order("left_date", { ascending: true }),
    supabase.from("consent_records").select("child_id").eq("kind", "privacy_notice").eq("notice_version", PRIVACY_NOTICE_VERSION),
  ]);
  const agreed = new Set((latestNotice ?? []).map((r) => r.child_id));
  const missing = (active ?? []).filter((c) => !c.enrolment_submitted_at || !c.health_consent || !agreed.has(c.id));
  const noPhotos = (active ?? []).filter((c) => !c.photo_consent);
  const cutoff = monthsAgo(CLEAR_AFTER_MONTHS);
  const isOwner = user.role === "owner";

  return (
    <>
      <PageHeader
        title="Data protection"
        subtitle="Consent, and clearing records the school no longer needs (Data Protection Act, 2012)."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Families still to agree">
          <p className="mb-2 text-sm text-stone-600">
            These children&apos;s parents haven&apos;t completed the enrolment form, or haven&apos;t agreed to the current{" "}
            <Link href="/privacy" className="text-amber-800 underline">
              privacy notice
            </Link>{" "}
            and health details. Ask them to open their child&apos;s details in the app and save the form.
          </p>
          {missing.length ? (
            <ul className="divide-y divide-stone-100 text-sm">
              {missing.map((c) => (
                <li key={c.id} className="py-2">
                  <Link href={`/owner/children/${c.id}`} className="underline">
                    {c.first_name} {c.last_name}
                  </Link>
                  <span className="text-stone-500">
                    {" "}
                    · {c.enrolment_submitted_at ? "needs to agree to the current notice" : "enrolment form not done"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Every family is up to date.</Empty>
          )}
          {noPhotos.length > 0 && (
            <p className="mt-3 text-sm text-stone-600">
              No photo consent: {noPhotos.map((c) => `${c.first_name} ${c.last_name}`).join(", ")}. Teachers&apos; photos of
              these children are hidden from all families.
            </p>
          )}
        </Card>

        <Card title="Children who have left">
          <p className="mb-2 text-sm text-stone-600">
            Within {CLEAR_AFTER_MONTHS} months of a child leaving, clear their health details, emergency contacts, extra
            pick-up people and photos. Their name, attendance, reports, incidents and fee records stay, as the school must
            keep these for 6 years. Do it sooner if a parent asks.
          </p>
          {left?.length ? (
            <ul className="divide-y divide-stone-100 text-sm">
              {left.map((c) => {
                const due = !!c.left_date && c.left_date <= cutoff;
                return (
                  <li key={c.id} className="space-y-2 py-3">
                    <p>
                      <span className="font-medium">
                        {c.first_name} {c.last_name}
                      </span>
                      <span className={due ? "text-red-700" : "text-stone-500"}>
                        {" "}
                        · left {c.left_date ? formatDay(c.left_date) : "(no date)"}
                        {due && " · due now"}
                      </span>
                    </p>
                    {isOwner && (
                      <ActionForm action={clearLeftChild.bind(null, c.id)}>
                        <label className="flex items-start gap-2 text-xs">
                          <input type="checkbox" name="confirm" required className="mt-0.5" />
                          <span>I understand this permanently deletes these details and can&apos;t be undone.</span>
                        </label>
                        <SubmitButton variant="secondary">Clear details</SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>Nothing to clear.</Empty>
          )}
          {!isOwner && <p className="mt-2 text-xs text-stone-500">Only the owner can clear records.</p>}
        </Card>

        <Card title="Cleared automatically" className="lg:col-span-2">
          <ul className="list-disc space-y-1 pl-5 text-sm text-stone-600">
            <li>Enquiries that didn&apos;t lead to a place: 12 months after the last update.</li>
            <li>SMS records: after 12 months. Failed pick-up PIN attempts: after 90 days.</li>
            <li>The change log: after 7 years.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}

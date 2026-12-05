# Data protection

How the app meets Ghana's Data Protection Act, 2012 (Act 843). This is a working record
for the school, not legal advice: have a Ghanaian lawyer or the Data Protection
Commission (DPC) confirm it before launch.

The school (DD Busy Bees Montessori) is the **data controller**. The services below are
**processors** acting on its instructions.

## What the app does

| Requirement | Where |
| --- | --- |
| Privacy notice at the point of collection | `/privacy`, linked from the home page, login, enquiry form, enrolment form and parent account |
| Fee, payment and refund terms (also needed for Paystack activation) | `/terms` |
| Agreement to the notice on the public enquiry form | required tick box; the notice version is saved on the enquiry |
| Consent for health details (special personal data), photos and outings | enrolment form; every change is kept in `consent_records` with the notice version |
| Photos only with consent | a parent sees a photo only if every child tagged has photo consent |
| Right of access | parents: **My account → Download my data** (JSON of everything their login can see) |
| Right to correction | parents edit their details in the app; anything else via a message to the office |
| Retention | automatic daily clean-up (`run_retention`), plus **Owner → Data protection** to clear a departed child's details |
| Least access | row-level security on every table; teachers see only their class and no fees, phone numbers or messages; office logins need two-step verification |
| Security | see [SECURITY.md](SECURITY.md) |

When the privacy notice changes in a way families should agree to again, bump
`PRIVACY_NOTICE_VERSION` in `src/lib/privacy.ts`. **Owner → Data protection** then lists
the families who still need to save the enrolment form again.

## Retention schedule

| Data | Kept for | How it's removed |
| --- | --- | --- |
| Enquiries that don't lead to a place | 12 months after last update | automatic (daily job), with their change-log copies |
| Health details, emergency contacts, extra pick-up people, photos | until the child leaves, then up to 12 months | owner clicks **Clear details** on Owner → Data protection |
| Child's name, attendance, reports, incidents | 6 years after leaving | manual, for now (ask a developer) |
| Invoices and payments | 6 years after leaving (tax records) | manual, for now |
| Staff records and clock-ins | 6 years after leaving | manual, for now |
| SMS log | 12 months | automatic |
| Failed pick-up PIN attempts | 90 days | automatic |
| Change log (`audit_log`) | 7 years | automatic; cleared health details are also stripped from it |
| Supabase backups | rolling, overwritten automatically | Supabase |

## Processors (record of processing)

| Processor | What for | Data | Where |
| --- | --- | --- | --- |
| Supabase | database, logins, photo storage | everything in the app | London, UK (eu-west-2) |
| Vercel | runs the website | passes through, request logs | Paris, France (cdg1) |
| Paystack | card and mobile money payments | parent name, phone or email, amounts | Paystack's servers (see their DPA) |
| Arkesel | SMS | parent phone numbers, message text | Ghana |
| Resend | email (receipts, staff invites) | email addresses, message text | United States |
| Cloudflare Turnstile | bot check on the enquiry form | browser signals, IP address | global |

Act 843 requires a written contract with each processor that holds them to the Act's
security standards. Accept each provider's data processing agreement (DPA) in their
dashboard, or keep a copy of the one in their terms, and file it with the DPC registration.

## Requests from parents and staff

1. Log the request (who, what, date). Reply within 21 days.
2. Check who is asking: it must be the parent on the child's record, or the staff member.
3. **Copy of data:** parents can download it themselves; for staff, export their rows from Supabase.
4. **Correction:** fix it in the app.
5. **Deletion:** for a child who has left, use **Clear details**. Fee and attendance records
   must be kept for 6 years, so explain that instead of deleting them.
6. Reply in writing (an app message is fine) and note what was done.

## If there is a data breach

A breach is any loss, theft, or access by the wrong person, for example a lost office
phone that was logged in, a leaked password, or a family seeing another child's data.

1. **Contain it (same day).** Log the person out everywhere (Supabase → Authentication →
   Users → the user → sign out), reset passwords, rotate leaked keys
   (`SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, `ARKESEL_API_KEY`, `RESEND_API_KEY`,
   `CRON_SECRET`, `CLOCK_QR_SECRET`) in Supabase/Vercel, and redeploy.
2. **Work out what happened.** Which records, which families, how many, since when.
   The owner can read the change log; Supabase and Vercel keep access logs.
3. **Tell the Data Protection Commission and the affected families** as soon as
   reasonably practicable (Act 843 requires both). Say what happened, what data, what you
   have done, and what they should do. Don't delay telling families unless the police or
   the DPC ask you to.
4. **Write it down** in a breach register, even for small breaches: date, what happened,
   who was affected, what was done, who was told and when.
5. **Fix the cause** and note the fix.

Keep these contacts with this plan: DPC (dataprotection.org.gh, moving to dpc.gov.gh; info@dataprotection.org.gh; +233 25 630 1533),
your developer, and the school's lawyer.

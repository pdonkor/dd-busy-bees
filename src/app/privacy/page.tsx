import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LegalLinks } from "@/components/legal-links";
import { PRIVACY_NOTICE_VERSION, SCHOOL_CONTACT } from "@/lib/privacy";

export const metadata: Metadata = {
  title: "Privacy notice · DD Busy Bees",
  description: "How DD Busy Bees Montessori collects, uses and protects personal information.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="pt-4 text-xl font-semibold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

const updated = new Date(`${PRIVACY_NOTICE_VERSION}T00:00:00Z`).toLocaleDateString("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 text-stone-700">
      <Link href="/" className="flex items-center gap-2">
        <Image src="/logo.png" alt="" width={48} height={48} className="h-12 w-12" />
        <span className="text-sm font-semibold uppercase tracking-wide text-amber-700">DD Busy Bees Montessori</span>
      </Link>
      <h1 className="mt-2 text-3xl font-semibold text-stone-900">Privacy notice</h1>
      <p className="mt-1 text-sm text-stone-500">Last updated {updated}</p>

      <div className="mt-6 space-y-3 leading-relaxed">
        <p>
          This notice explains what personal information {SCHOOL_CONTACT.name} (&quot;the school&quot;, &quot;we&quot;)
          collects about children, their families and our staff, why we need it, who we share it with, how long we keep
          it, and your rights. We are the data controller for this information under Ghana&apos;s Data Protection Act,
          2012 (Act 843).
        </p>

        <Section title="What we collect">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Enquiries:</strong> your name, relationship to the child, phone number, email if you give it, your
              child&apos;s name, date of birth, preferred start date and any message you send.
            </li>
            <li>
              <strong>Children:</strong> name, date of birth, class, start and leaving dates, attendance (when they
              arrive and leave and who collected them), daily activity notes and photos, progress records and termly
              reports, accident, incident and illness reports.
            </li>
            <li>
              <strong>Health details:</strong> allergies, medical notes and your doctor or clinic&apos;s details. This is
              special personal data, so we only hold it with your agreement on the enrolment form, and only so we can
              keep your child safe.
            </li>
            <li>
              <strong>Parents and guardians:</strong> name, phone number, email, relationship to the child, your
              messages to the office, your choices about photos, outings and SMS, and a scrambled (hashed) copy of your
              pick-up PIN. We never store the PIN itself.
            </li>
            <li>
              <strong>Other people you give us:</strong> emergency contacts and extra people allowed to collect your
              child. Please tell them you have given us their details.
            </li>
            <li>
              <strong>Fees:</strong> invoices, payments and receipts. Card and mobile money details are handled by
              Paystack; we never see or store your card number or mobile money PIN.
            </li>
            <li>
              <strong>Staff:</strong> name, phone, email, role and class, rota, clock-in and clock-out times, and how far
              from the school the phone was when clocking in. We do not store staff locations.
            </li>
            <li>
              <strong>Security records:</strong> a log of changes made in the app (who changed what and when), and a
              scrambled copy of the internet address used to send an enquiry, to stop spam.
            </li>
          </ul>
        </Section>

        <Section title="Why we use it">
          <ul className="list-disc space-y-1 pl-5">
            <li>To consider enquiries and arrange visits.</li>
            <li>To care for and educate your child, keep them safe and know who may collect them.</li>
            <li>To keep you informed about your child&apos;s day, progress, notices and events.</li>
            <li>To bill fees, take payments and send receipts and reminders.</li>
            <li>To run the school: staffing, ratios, safety checks and records the school must keep by law.</li>
          </ul>
          <p>
            We use this information because it is needed for your child&apos;s place at the school, because the law
            requires it, to protect your child&apos;s safety, or because you agreed to it (health details, photos and
            outings). We do not sell personal information, use it for advertising, or send marketing messages.
          </p>
        </Section>

        <Section title="Photos">
          <p>
            Teachers only take photos for the app if you agree on the enrolment form. Photos are private: they are only
            seen by school staff and the families of the children in them. A group photo is hidden from all families
            unless every child in it has photo consent. We never put photos of children on the public website or social
            media without asking you separately. You can change your choice at any time in the app.
          </p>
        </Section>

        <Section title="Who can see it">
          <p>Inside the school, people see only what their role needs:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>The owner and office staff see school records. They must use two-step verification to log in.</li>
            <li>
              Teachers see the children in their own class, including allergies and medical notes, but not fees, family
              phone numbers or messages. Teachers cannot send messages.
            </li>
            <li>Parents see only their own children.</li>
          </ul>
          <p>We use these service providers, who process data only on our instructions:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Supabase</strong>: database, logins and photo storage, on servers in London, United Kingdom.
            </li>
            <li>
              <strong>Vercel</strong>: runs the website, on servers in Paris, France.
            </li>
            <li>
              <strong>Paystack</strong>: card and mobile money payments.
            </li>
            <li>
              <strong>Arkesel</strong>: SMS messages, in Ghana.
            </li>
            <li>
              <strong>Resend</strong>: emails such as receipts and staff invitations.
            </li>
            <li>
              <strong>Cloudflare</strong>: the check that stops robots sending fake enquiries.
            </li>
          </ul>
          <p>
            Some of these providers store data outside Ghana, in the United Kingdom, the European Union or the United
            States. We choose providers that protect data to a standard at least as high as Ghanaian law requires, and
            data is encrypted when it travels and when it is stored. We may also share information when the law requires
            it, for example with the Ghana Education Service, health authorities, social welfare or the police where a
            child&apos;s safety is at risk.
          </p>
        </Section>

        <Section title="How long we keep it">
          <ul className="list-disc space-y-1 pl-5">
            <li>Enquiries that don&apos;t lead to a place: deleted 12 months after the last contact.</li>
            <li>
              Health details, emergency contacts, extra pick-up people and photos: deleted within 12 months of your
              child leaving the school.
            </li>
            <li>
              Attendance, reports, accident and incident records, and fee records: kept for 6 years after your child
              leaves, because the school may need them to answer questions, meet tax rules or deal with claims, then
              deleted.
            </li>
            <li>Staff records: kept for 6 years after the person leaves.</li>
            <li>SMS records: 12 months. The change log: 7 years.</li>
          </ul>
        </Section>

        <Section title="How we protect it">
          <p>
            Every record is protected by access rules in the database itself, so one family can never see another
            family&apos;s information. Office logins need two-step verification, photo links expire after an hour, phone
            location data is removed from photos, and changes are logged. If a breach ever puts your information at
            risk, we will tell you and the Data Protection Commission as soon as reasonably practicable.
          </p>
        </Section>

        <Section title="Your rights">
          <p>Under the Data Protection Act you can:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              ask for a copy of the information we hold about you and your child. Parents can download it any time from{" "}
              <strong>My account</strong> in the app;
            </li>
            <li>ask us to correct anything that is wrong. You can update most details yourself in the app;</li>
            <li>ask us to delete information we no longer need, or to stop using it;</li>
            <li>change your mind about photos, outings and daily SMS at any time;</li>
            <li>
              complain to the{" "}
              <a href="https://dataprotection.org.gh" className="text-amber-800 underline">
                Data Protection Commission
              </a>{" "}
              if you are unhappy with how we handle your information.
            </li>
          </ul>
          <p>
            To use these rights, send a message to the office in the app, call us on{" "}
            <a href={SCHOOL_CONTACT.phoneHref} className="text-amber-800 underline">
              {SCHOOL_CONTACT.phone}
            </a>
            , email{" "}
            <a href={`mailto:${SCHOOL_CONTACT.email}`} className="text-amber-800 underline">
              {SCHOOL_CONTACT.email}
            </a>
            , or write to us at {SCHOOL_CONTACT.address}. We will reply within 21 days.
          </p>
        </Section>

        <Section title="Changes to this notice">
          <p>
            If we change this notice in a way that affects you, we will tell you in the app and ask you to agree again
            where needed.
          </p>
        </Section>
      </div>

      <LegalLinks className="mt-10" />
    </main>
  );
}

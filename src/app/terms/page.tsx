import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LegalLinks } from "@/components/legal-links";
import { SCHOOL_CONTACT } from "@/lib/privacy";

export const metadata: Metadata = {
  title: "Fees and payment terms · DD Busy Bees",
  description: "How fees, payments and refunds work at DD Busy Bees Montessori.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="pt-4 text-xl font-semibold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 text-stone-700">
      <Link href="/" className="flex items-center gap-2">
        <Image src="/logo.png" alt="" width={48} height={48} className="h-12 w-12" />
        <span className="text-sm font-semibold uppercase tracking-wide text-amber-700">DD Busy Bees Montessori</span>
      </Link>
      <h1 className="mt-2 text-3xl font-semibold text-stone-900">Fees and payment terms</h1>
      <p className="mt-1 text-sm text-stone-500">Last updated 5 December 2026</p>

      <div className="mt-6 space-y-3 leading-relaxed">
        <p>
          These terms explain how fees and payments work at {SCHOOL_CONTACT.name}. Your child&apos;s offer letter or
          admission agreement with the school also applies. Where the two differ, the admission agreement wins.
        </p>

        <Section title="What you pay">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>School fees</strong> are charged once a term. The invoice appears in the app when the term starts.
            </li>
            <li>
              <strong>Uniform</strong> and other one-off items, such as books or outings, are charged on their own
              invoice.
            </li>
            <li>
              <strong>Feeding</strong>, for children on a feeding plan, is charged for each day your child attends. You
              are not charged for days your child is absent.
            </li>
            <li>Any sibling discount the school offers is applied automatically on the invoice.</li>
          </ul>
          <p>All amounts are in Ghana cedis (GHS). The school will tell you about fee changes before the term they apply to.</p>
        </Section>

        <Section title="How to pay">
          <p>
            You can pay in the app by mobile money or card through Paystack, a payment provider licensed by the Bank of
            Ghana, or pay cash or bank transfer at the school office. A payment shows as received once Paystack confirms
            it, and you get a receipt by SMS (and email if you ask for it). The school never asks for your card number or
            mobile money PIN, and never sees them.
          </p>
        </Section>

        <Section title="When to pay">
          <p>
            Fees are due by the date shown on the invoice. If a balance is overdue, the school sends a reminder by SMS at
            most once a week. If you are having difficulty paying, please speak to the office; we would rather agree a plan
            with you.
          </p>
        </Section>

        <Section title="Refunds">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              If you pay twice or pay too much by mistake, we refund the extra in full, or keep it as credit if you prefer.
              Refunds go back the way you paid, usually within 14 days.
            </li>
            <li>
              School fees for a term that has started are not normally refundable. If your child leaves, please tell the
              office in writing; we will discuss any refund for a term that has not started.
            </li>
            <li>Feeding charges are only for days attended, so there is nothing to refund for absences.</li>
            <li>Unworn uniform can be returned for a refund within 14 days of issue.</li>
          </ul>
        </Section>

        <Section title="Questions or disputes">
          <p>
            If you think an invoice or payment is wrong, send a message to the office in the app or speak to the office.
            We will look into it and reply within 14 days. Payments are never changed or deleted: if a charge is wrong,
            the office cancels it with a written reason, so there is always a clear record.
          </p>
          <p>
            You can call us on{" "}
            <a href={SCHOOL_CONTACT.phoneHref} className="text-amber-800 underline">
              {SCHOOL_CONTACT.phone}
            </a>
            , email{" "}
            <a href={`mailto:${SCHOOL_CONTACT.email}`} className="text-amber-800 underline">
              {SCHOOL_CONTACT.email}
            </a>{" "}
            or write to us at {SCHOOL_CONTACT.address}. Our{" "}
            <Link href="/privacy" className="text-amber-800 underline">
              privacy notice
            </Link>{" "}
            explains how we handle your information.
          </p>
        </Section>
      </div>

      <LegalLinks className="mt-10" />
    </main>
  );
}

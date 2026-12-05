import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/form-status";
import { LegalLinks } from "@/components/legal-links";
import { Field, Input, Select, Textarea } from "@/components/ui";
import { submitEnquiry } from "./actions";

export const metadata: Metadata = {
  title: "Enquire about a place · DD Busy Bees",
  description: "Ask about a place for your child at DD Busy Bees Montessori.",
};

export default async function EnquirePage() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  // The bot-check script needs this page's nonce to pass the Content-Security-Policy.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <Link href="/" className="flex items-center gap-2">
        <Image src="/logo.png" alt="" width={48} height={48} className="h-12 w-12" />
        <span className="text-sm font-semibold uppercase tracking-wide text-amber-700">DD Busy Bees Montessori</span>
      </Link>
      <h1 className="mt-1 text-3xl font-semibold text-stone-900">Ask about a place</h1>
      <p className="mt-2 text-stone-600">
        Tell us a little about your child and we&apos;ll call you to arrange a visit. It only takes a minute.
      </p>
      <div className="mt-6 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <ActionForm action={submitEnquiry}>
          <fieldset className="space-y-3">
            <legend className="mb-1 font-semibold">About you</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Your name">
                <Input name="parent_name" required maxLength={120} autoComplete="name" />
              </Field>
              <Field label="You are the child's…">
                <Select name="relationship" defaultValue="mother">
                  <option value="mother">Mother</option>
                  <option value="father">Father</option>
                  <option value="guardian">Guardian</option>
                  <option value="other">Other</option>
                </Select>
              </Field>
              <Field label="Mobile number">
                <Input name="phone" type="tel" inputMode="tel" required placeholder="024 123 4567" autoComplete="tel" />
              </Field>
              <Field label="Email (optional)">
                <Input name="email" type="email" maxLength={200} autoComplete="email" />
              </Field>
            </div>
          </fieldset>
          <fieldset className="space-y-3 pt-2">
            <legend className="mb-1 font-semibold">About your child</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="First name">
                <Input name="child_first_name" required maxLength={80} />
              </Field>
              <Field label="Surname">
                <Input name="child_last_name" required maxLength={80} />
              </Field>
              <Field label="Date of birth">
                <Input name="child_dob" type="date" required />
              </Field>
              <Field label="Preferred start date (optional)">
                <Input name="start_date" type="date" />
              </Field>
            </div>
            <Field label="Sessions wanted (optional)">
              <Select name="sessions" defaultValue="">
                <option value="">Not sure yet</option>
                <option value="Full day, 5 days">Full day, 5 days a week</option>
                <option value="Half day, 5 days">Half day, 5 days a week</option>
                <option value="Part week">Some days of the week</option>
              </Select>
            </Field>
            <Field label="Anything else? (optional)">
              <Textarea name="message" maxLength={2000} />
            </Field>
          </fieldset>
          {/* Honeypot: hidden from people, filled in by bots. */}
          <div aria-hidden="true" className="absolute left-[-9999px]">
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="privacy_ok" required className="mt-1" />
            <span>
              I have read the{" "}
              <Link href="/privacy" target="_blank" className="text-amber-800 underline">
                privacy notice
              </Link>{" "}
              and agree that the school may use these details to contact me about a place.
            </span>
          </label>
          {siteKey && <div className="cf-turnstile" data-sitekey={siteKey} />}
          <SubmitButton pendingText="Sending…">Send enquiry</SubmitButton>
          <p className="text-xs text-stone-500">
            We only use these details to contact you about a place, and delete them after 12 months if your child
            doesn&apos;t join us.
          </p>
        </ActionForm>
      </div>
      <LegalLinks className="mt-6" />
      {siteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" nonce={nonce} async defer />}
    </main>
  );
}

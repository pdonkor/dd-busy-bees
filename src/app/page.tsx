import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LegalLinks } from "@/components/legal-links";
import { SCHOOL_CONTACT } from "@/lib/privacy";
import { redirect } from "next/navigation";
import { Bee, FeatureIcon, Flower, HoneycombBackground } from "@/components/illustrations";
import { getCurrentUser, HOME_BY_ROLE } from "@/lib/auth";
import { hasSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "DD Busy Bees Montessori · Afienya",
  description:
    "DD Busy Bees Montessori in Afienya, on the Dodowa Road. A warm, hands-on Montessori start for your child. Strive. Believe. Achieve.",
};

const FEATURES = [
  {
    icon: "hands",
    title: "Hands-on learning",
    text: "Children learn by doing, with Montessori materials that build focus, confidence and a love of discovery.",
  },
  {
    icon: "heart",
    title: "Caring teachers",
    text: "Small classes and teachers who know every child by name, and notice the little steps as well as the big ones.",
  },
  {
    icon: "meal",
    title: "Healthy daily meals",
    text: "A warm meal every school day, so children have the energy to play, learn and grow.",
  },
  {
    icon: "shield",
    title: "Safe and secure",
    text: "Children are signed in and out each day, and only the people you name can collect them.",
  },
] as const;

const PARENT_APP = [
  "See your child's day: attendance, meals, naps and activities",
  "Photos and progress updates from the classroom",
  "Pay school fees by Mobile Money or card",
  "Notices from the school, straight to your phone",
];

export default async function Home() {
  if (hasSupabaseEnv()) await sendSignedInUsersHome();
  return (
    <div className="bg-amber-50/60 text-stone-800">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="flex items-center gap-2">
          <Image src="/logo.png" alt="" width={44} height={44} className="h-11 w-11" />
          <span className="font-semibold leading-tight text-stone-900">
            DD Busy Bees
            <span className="block text-xs font-medium text-amber-700">Montessori</span>
          </span>
        </Link>
        <Link
          href="/login"
          className="rounded-full border border-amber-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 hover:bg-amber-100"
        >
          Parent &amp; staff log in
        </Link>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <HoneycombBackground className="absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-6 md:grid-cols-2 md:pb-24 md:pt-12">
          <div className="text-center md:text-left">
            <p className="inline-block rounded-full bg-amber-200/70 px-3 py-1 text-sm font-semibold text-amber-900">
              Akwaaba! Welcome to
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-stone-900 sm:text-5xl">
              DD Busy Bees <span className="text-amber-600">Montessori</span>
            </h1>
            <p className="mt-3 font-serif text-xl italic text-stone-600">Living to learn, learning to live</p>
            <p className="mx-auto mt-5 max-w-md text-lg text-stone-700 md:mx-0">
              A happy, hands-on place where little ones grow in confidence, kindness and curiosity, right here in
              Afienya.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link
                href="/enquire"
                className="rounded-full bg-amber-500 px-6 py-3 text-base font-semibold text-stone-950 shadow-md shadow-amber-500/30 hover:bg-amber-400"
              >
                Ask about a place
              </Link>
              <Link
                href="/login"
                className="rounded-full border-2 border-stone-900 px-6 py-3 text-base font-semibold text-stone-900 hover:bg-stone-900 hover:text-amber-50"
              >
                Log in
              </Link>
            </div>
          </div>

          <div className="relative mx-auto flex h-80 w-80 items-center justify-center sm:h-96 sm:w-96">
            <div className="absolute inset-4 rounded-full bg-gradient-to-br from-amber-200 via-yellow-100 to-rose-100" />
            <div className="absolute inset-0 rounded-full border-4 border-dashed border-amber-300/70 motion-safe:animate-[spin_60s_linear_infinite]" />
            <Image
              src="/logo.png"
              alt="DD Busy Bees Montessori logo: Strive. Believe. Achieve. Since 2021"
              width={358}
              height={358}
              priority
              className="relative h-64 w-64 drop-shadow-xl sm:h-72 sm:w-72"
            />
            <Bee className="bee-float absolute -left-2 top-6 h-14 w-14" />
            <Bee className="bee-float-slow absolute -right-4 bottom-16 h-10 w-10" flip />
            <Flower className="absolute -bottom-4 left-4 h-20 w-14" petal="#f472b6" />
            <Flower className="absolute -bottom-2 right-8 h-16 w-11" petal="#a78bfa" />
          </div>
        </div>
        <svg viewBox="0 0 1440 80" className="relative block w-full text-white" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 40c240 40 480 40 720 0s480-40 720 0v40H0z" fill="currentColor" />
        </svg>
      </section>

      {/* Motto */}
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-amber-700">Our motto</p>
          <p className="mt-3 text-3xl font-extrabold text-stone-900 sm:text-4xl">
            Strive <span className="text-amber-500">·</span> Believe <span className="text-amber-500">·</span> Achieve
          </p>
          <p className="mx-auto mt-4 max-w-2xl text-stone-600">
            Since 2021 we have helped children take their first steps in learning, following the Montessori way: respect
            for each child, freedom within kind limits, and learning at their own pace.
          </p>
        </div>

        {/* Why families choose us */}
        <div className="mx-auto grid max-w-6xl gap-5 px-4 pb-20 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={`rounded-3xl p-6 shadow-sm ring-1 ring-stone-900/5 ${
                ["bg-rose-50", "bg-sky-50", "bg-amber-50", "bg-lime-50"][i]
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm">
                <FeatureIcon name={f.icon} />
              </div>
              <h2 className="mt-4 text-lg font-bold text-stone-900">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* For parents */}
      <section className="relative overflow-hidden bg-stone-900 text-amber-50">
        <HoneycombBackground className="absolute inset-0 opacity-60" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-amber-400">For our families</p>
            <h2 className="mt-2 text-3xl font-extrabold">Stay close to your child&apos;s day</h2>
            <p className="mt-3 text-stone-300">
              Every Busy Bees family gets their own account. Add it to your phone&apos;s home screen and it works like an
              app.
            </p>
            <ul className="mt-6 space-y-3">
              {PARENT_APP.map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-stone-900">
                    ✓
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/login"
              className="mt-8 inline-block rounded-full bg-amber-400 px-6 py-3 font-semibold text-stone-950 hover:bg-amber-300"
            >
              Log in to your account
            </Link>
          </div>
          <div className="mx-auto w-64 rotate-2 rounded-[2.5rem] border-8 border-stone-700 bg-amber-50 p-4 text-stone-800 shadow-2xl">
            <div className="flex items-center gap-2">
              <Image src="/logo.png" alt="" width={28} height={28} className="h-7 w-7" />
              <span className="text-sm font-semibold">Today at Busy Bees</span>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <div className="rounded-xl bg-white p-3 shadow-sm">🌞 Arrived 7:42 am</div>
              <div className="rounded-xl bg-white p-3 shadow-sm">🎨 Painting and counting beads</div>
              <div className="rounded-xl bg-white p-3 shadow-sm">🍲 Ate all of lunch</div>
              <div className="rounded-xl bg-white p-3 shadow-sm">😴 Nap: 1 hr 10 min</div>
            </div>
          </div>
        </div>
      </section>

      {/* Visit us */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-400 to-yellow-300 px-6 py-12 text-center shadow-lg sm:px-12">
          <Bee className="bee-float absolute right-6 top-4 hidden h-12 w-12 sm:block" flip />
          <Bee className="bee-float-slow absolute bottom-4 left-8 hidden h-9 w-9 sm:block" />
          <h2 className="text-3xl font-extrabold text-stone-900">Come and visit us</h2>
          <p className="mx-auto mt-3 max-w-xl text-stone-800">
            We&apos;d love to show you around. Tell us a little about your child and we&apos;ll call you to arrange a
            visit.
          </p>
          <Link
            href="/enquire"
            className="mt-6 inline-block rounded-full bg-stone-900 px-7 py-3 font-semibold text-amber-50 hover:bg-stone-800"
          >
            Ask about a place
          </Link>
        </div>
      </section>

      <footer className="border-t border-amber-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-8 text-center text-sm text-stone-600 sm:flex-row sm:justify-between sm:text-left">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="" width={40} height={40} className="h-10 w-10" />
            <div>
              <p className="font-semibold text-stone-900">DD Busy Bees Montessori</p>
              <p>Afienya, Dodowa Road (Atta Mensah)</p>
              <p>
                <a href={SCHOOL_CONTACT.phoneHref} className="hover:underline">
                  {SCHOOL_CONTACT.phone}
                </a>
                {" · "}
                <a href={`mailto:${SCHOOL_CONTACT.email}`} className="hover:underline">
                  {SCHOOL_CONTACT.email}
                </a>
              </p>
            </div>
          </div>
          <div className="space-y-1">
            <p>© {new Date().getFullYear()} DD Busy Bees Montessori</p>
            <LegalLinks className="sm:justify-end" />
          </div>
        </div>
      </footer>
    </div>
  );
}

async function sendSignedInUsersHome() {
  const user = await getCurrentUser();
  if (user) redirect(HOME_BY_ROLE[user.role]);

  // Logged in but no active profile (e.g. deactivated): end the session.
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();
  if (authUser) {
    await supabase.auth.signOut();
    redirect("/login?inactive=1");
  }
}

import Link from "next/link";

/** Links to the privacy notice and fee terms, for the public pages' footers. */
export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={`flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-stone-500 ${className}`}>
      <Link href="/privacy" className="underline hover:text-stone-800">
        Privacy notice
      </Link>
      <Link href="/terms" className="underline hover:text-stone-800">
        Fees and payment terms
      </Link>
    </nav>
  );
}

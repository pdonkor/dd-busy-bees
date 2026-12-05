import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { today } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Everything a parent can see about their own family, read through their own login, so
// the database's access rules decide what is included (a parent's right of access under
// Ghana's Data Protection Act, 2012).
const TABLES = [
  "children",
  "guardians",
  "emergency_contacts",
  "authorised_pickups",
  "consent_records",
  "attendance",
  "activity_children",
  "activity_logs",
  "incidents",
  "reports",
  "invoices",
  "invoice_lines",
  "feeding_charges",
  "payments",
  "messages",
] as const;

export async function GET() {
  const user = await requireRole("parent");
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, email, receipt_email, daily_sms, created_at")
    .eq("id", user.id)
    .single();
  const sections = await Promise.all(
    TABLES.map(async (t) => {
      const { data } = await supabase.from(t).select("*").limit(10000);
      return [t, data ?? []] as const;
    }),
  );
  const body = JSON.stringify(
    { exported_at: new Date().toISOString(), school: "DD Busy Bees Montessori", you: profile, ...Object.fromEntries(sections) },
    null,
    2,
  );
  return new NextResponse(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="dd-busy-bees-my-data-${today()}.json"`,
      "cache-control": "no-store",
    },
  });
}

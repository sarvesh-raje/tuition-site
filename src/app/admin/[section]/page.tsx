import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Management from "../management";

export const dynamic = "force-dynamic";

export default async function AdminSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!["batches", "students", "attendance", "fees", "settings"].includes(section)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const indiaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [batchResult, studentResult, settingsResult, attendanceResult, paymentResult] = await Promise.all([
    supabase.from("batches").select("*").order("class_level").order("name"),
    supabase.from("students").select("*").order("name"),
    supabase.from("settings").select("*").eq("owner_id", user.id).maybeSingle(),
    supabase.from("attendance").select("*").eq("date", indiaDate),
    supabase.from("payments").select("*").order("created_at", { ascending: false }).limit(100)
  ]);
  const errors = [batchResult.error, studentResult.error, settingsResult.error, attendanceResult.error, paymentResult.error].filter(Boolean);
  if (errors.length) throw new Error(errors.map(e => e?.message).join("; "));
  return <Management section={section} batches={batchResult.data || []} students={studentResult.data || []} settings={settingsResult.data} attendance={attendanceResult.data || []} payments={paymentResult.data || []} today={indiaDate} />;
}

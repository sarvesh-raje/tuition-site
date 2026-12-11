import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Management from "../management";
import FeesManagement from "../fees";

export const dynamic = "force-dynamic";

export default async function AdminSection({
  params,
  searchParams
}: {
  params: Promise<{ section: string }>;
  searchParams?: Promise<{ date?: string | string[] }>;
}) {
  const { section } = await params;
  if (!["batches", "students", "attendance", "fees", "settings"].includes(section)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (section === "fees") {
    const indiaMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(new Date()) + "-01";
    const [batchResult, studentResult, settingsResult, paymentResult, planResult, installmentResult] = await Promise.all([
      supabase.from("batches").select("*").eq("owner_id", user.id).order("class_level").order("name"),
      supabase.from("students").select("*").eq("owner_id", user.id).order("name"),
      supabase.from("settings").select("*").eq("owner_id", user.id).maybeSingle(),
      supabase.from("payments").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(1000),
      supabase.from("student_fee_plans").select("*").eq("owner_id", user.id),
      supabase.from("fee_installments").select("*").eq("owner_id", user.id).order("installment_number")
    ]);
    const errors = [batchResult.error, studentResult.error, settingsResult.error, paymentResult.error, planResult.error, installmentResult.error].filter(Boolean);
    if (errors.length) throw new Error(errors.map((e) => e?.message).join("; "));
    return <FeesManagement batches={batchResult.data || []} students={studentResult.data || []} settings={settingsResult.data} payments={paymentResult.data || []} plans={planResult.data || []} installments={installmentResult.data || []} initialMonth={indiaMonth} />;
  }
  const indiaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const query = searchParams ? await searchParams : {};
  const requestedDate = Array.isArray(query.date) ? query.date[0] : query.date;
  const selectedDate = section === "attendance" && requestedDate && /^\\d{4}-\\d{2}-\\d{2}$/.test(requestedDate) ? requestedDate : indiaDate;
  const [batchResult, studentResult, settingsResult, attendanceResult, paymentResult] = await Promise.all([
    supabase.from("batches").select("*").order("class_level").order("name"),
    supabase.from("students").select("*").order("name"),
    supabase.from("settings").select("*").eq("owner_id", user.id).maybeSingle(),
    supabase.from("attendance").select("*").eq("date", selectedDate),
    supabase.from("payments").select("*").order("created_at", { ascending: false }).limit(100)
  ]);
  const errors = [batchResult.error, studentResult.error, settingsResult.error, attendanceResult.error, paymentResult.error].filter(Boolean);
  if (errors.length) throw new Error(errors.map(e => e?.message).join("; "));
  return <Management section={section} batches={batchResult.data || []} students={studentResult.data || []} settings={settingsResult.data} attendance={attendanceResult.data || []} payments={paymentResult.data || []} today={selectedDate} />;
}

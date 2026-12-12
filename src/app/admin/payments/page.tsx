import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PaymentsClient from "./payments-client";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: students, error: studentsError }, { data: batches, error: batchesError }, { data: payments, error: paymentsError }, { data: settings, error: settingsError }] = await Promise.all([
    supabase.from("students").select("id,name,enrolment_id,parent_name,parent_phone,batch_id,is_active").eq("owner_id", user.id).order("name"),
    supabase.from("batches").select("id,name,class_level").eq("owner_id", user.id).order("class_level").order("name"),
    supabase.from("payments").select("id,student_id,amount,label,method,note,receipt_token,confirmed_at,created_at").eq("owner_id", user.id).order("confirmed_at", { ascending: false }).limit(2000),
    supabase.from("settings").select("coaching_name").eq("owner_id", user.id).maybeSingle()
  ]);
  const errors = [studentsError, batchesError, paymentsError, settingsError].filter(Boolean);
  if (errors.length) throw new Error(errors.map((error) => error?.message).join("; "));
  return <PaymentsClient students={students || []} batches={batches || []} payments={payments || []} coachingName={settings?.coaching_name || "MV²"} />;
}

import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Management from "../management";

export const dynamic = "force-dynamic";

export default async function AdminSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!["batches", "students", "settings"].includes(section)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: batches, error: batchError }, { data: students, error: studentError }, { data: settings, error: settingsError }] = await Promise.all([
    supabase.from("batches").select("*").eq("owner_id", user.id).order("class_level").order("name"),
    supabase.from("students").select("*").eq("owner_id", user.id).order("name"),
    supabase.from("settings").select("*").eq("owner_id", user.id).maybeSingle()
  ]);
  const errors = [batchError, studentError, settingsError].filter(Boolean);
  if (errors.length) throw new Error(errors.map((error) => error?.message).join("; "));
  return <Management section={section} batches={batches || []} students={students || []} settings={settings} attendance={[]} payments={[]} today="" />;
}

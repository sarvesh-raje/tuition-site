import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { updateSettings } from "../actions";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: settings, error } = await supabase.from("settings").select("coaching_name,tagline,teacher_phone,address").eq("owner_id", user.id).maybeSingle();
  if (error) throw new Error(error.message);
  const input = "mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
  const label = "block text-sm font-semibold text-slate-700 dark:text-slate-200";
  return <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-7 dark:bg-slate-950 sm:px-7"><div className="mx-auto max-w-3xl">
    <header><Link href="/admin" className="text-sm font-semibold text-indigo-600">← Teacher workspace</Link><p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Configuration</p><h1 className="mt-1 text-3xl font-black dark:text-white">Settings</h1><p className="mt-2 text-sm text-slate-500">Manage the coaching identity and public contact details.</p></header>
    <form action={updateSettings} className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-7"><h2 className="text-lg font-extrabold dark:text-white">Coaching profile</h2><div className="mt-5 space-y-4">
      <label className={label}>Coaching name<input name="coaching_name" required defaultValue={settings?.coaching_name || ""} placeholder="MV²" className={input}/></label>
      <label className={label}>Tagline<textarea name="tagline" rows={3} defaultValue={settings?.tagline || ""} placeholder="A short line about your classes" className={input}/></label>
      <label className={label}>Teacher phone<input name="teacher_phone" type="tel" defaultValue={settings?.teacher_phone || ""} placeholder="Include country code if available" className={input}/></label>
      <label className={label}>Address<textarea name="address" rows={2} defaultValue={settings?.address || ""} placeholder="Coaching address" className={input}/></label>
    </div><button className="mt-6 min-h-12 w-full rounded-xl bg-[#1c355c] px-5 py-3 text-sm font-bold text-white">Save settings</button></form>
    <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
  </div></main>;
}

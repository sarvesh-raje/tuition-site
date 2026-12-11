import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function AdminHome() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ count: students }, { count: batches }, { data: settings }] = await Promise.all([
    supabase.from("students").select("*", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("batches").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("settings").select("coaching_name,teacher_name").eq("owner_id", user.id).maybeSingle()
  ]);
  const links = [
    ["Batches", "Manage classes, timings and monthly fees", "/admin/batches"],
    ["Students", "Add, edit, archive and restore student records", "/admin/students"],
    ["Attendance", "Record and review attendance by date", "/admin/attendance"],
    ["Fees", "Review, record and correct fee payments", "/admin/fees"],
    ["Settings", "Update coaching details and contact number", "/admin/settings"]
  ];
  return (
    <main className="min-h-screen px-5 pb-24 pt-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3"><span className="brand-mark">mv<sup>2</sup></span><div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600">Teacher workspace</p><h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950">{settings?.coaching_name || "mv²"}</h1><p className="mt-0.5 text-sm text-slate-500">{settings?.teacher_name || "Mr. Vivekanand Suryawanshi"}</p></div></div>
          <form action="/auth/signout" method="post"><button className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-rose-200 hover:text-rose-600">Sign out</button></form>
        </header>
        <section className="mt-8 grid grid-cols-2 gap-3">
          <div className="rounded-3xl bg-gradient-to-br from-indigo-700 to-indigo-950 p-5 text-white shadow-lg shadow-indigo-900/10"><p className="text-sm font-medium text-indigo-200">Active students</p><p className="mt-3 text-4xl font-black tracking-tight">{students ?? 0}</p><p className="mt-1 text-xs text-indigo-200">Currently enrolled</p></div>
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-medium text-slate-500">Active batches</p><p className="mt-3 text-4xl font-black tracking-tight text-slate-950">{batches ?? 0}</p><p className="mt-1 text-xs text-slate-400">Currently running</p></div>
        </section>
        <div className="mt-10 flex items-end justify-between"><div><p className="section-eyebrow">QUICK ACCESS</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">Manage your class</h2></div><span className="text-xs font-medium text-slate-400">Your workspace</span></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">{links.map(([title, desc, url]) => <Link key={url} href={url} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg"><div className="flex items-center justify-between"><h3 className="font-bold text-slate-900">{title}</h3><span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-lg font-semibold text-indigo-700 transition group-hover:bg-indigo-600 group-hover:text-white">↗</span></div><p className="mt-3 text-sm leading-6 text-slate-500">{desc}</p></Link>)}</div>
        <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
      </div>
    </main>
  );
}
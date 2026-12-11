import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function AdminHome() {
  const supabase=await createClient(); const {data:{user}}=await supabase.auth.getUser(); if(!user) redirect("/login");
  const [{count:students},{count:batches},{data:settings}] = await Promise.all([
    supabase.from("students").select("*",{count:"exact",head:true}),
    supabase.from("batches").select("*",{count:"exact",head:true}).eq("status","active"),
    supabase.from("settings").select("coaching_name").limit(1).maybeSingle()
  ]);
  const links=[["Batches","Manage classes, timings and monthly fees","/admin/batches"],["Attendance","Record daily student attendance","/admin/attendance"],["Fees","Review and record fee payments","/admin/fees"],["Settings","Update coaching details and contact number","/admin/settings"]];
  return <main className="min-h-screen px-5 pb-24 pt-8"><div className="mx-auto max-w-3xl"><header className="flex items-center justify-between"><div><p className="text-sm text-indigo-600">Teacher dashboard</p><h1 className="mt-1 text-2xl font-bold">{settings?.coaching_name || "My Maths Classes"}</h1></div><form action="/auth/signout" method="post"><button className="rounded-full border border-slate-200 px-4 py-2 text-sm">Sign out</button></form></header>
  <section className="mt-8 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-indigo-700 p-5 text-white"><p className="text-sm text-indigo-100">Students</p><p className="mt-2 text-3xl font-bold">{students ?? 0}</p></div><div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-indigo-100"><p className="text-sm text-slate-500">Active batches</p><p className="mt-2 text-3xl font-bold text-indigo-950">{batches ?? 0}</p></div></section>
  <h2 className="mt-9 text-lg font-bold">Manage your class</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{links.map(([title,desc,url])=><Link key={url} href={url} className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm transition hover:border-indigo-300"><h3 className="font-bold">{title} <span className="float-right text-indigo-500">→</span></h3><p className="mt-2 text-sm text-slate-500">{desc}</p></Link>)}</div><footer className="mt-14 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer></div></main>;
}
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import BrandLogo from "@/components/brand-logo";

export const dynamic = "force-dynamic";
const todayInIndia=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());

export default async function AdminHome(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login");
 const today=todayInIndia();
 const [{count:batches,error:batchError},{count:studentCount,error:studentError},{data:attendance,error:attendanceError},{data:settings}] = await Promise.all([
  supabase.from("batches").select("id",{count:"exact",head:true}).eq("owner_id",user.id).eq("status","active"),
  supabase.from("students").select("id",{count:"exact",head:true}).eq("owner_id",user.id).eq("is_active",true),
  supabase.from("attendance").select("status").eq("owner_id",user.id).eq("date",today),
  supabase.from("settings").select("coaching_name,teacher_name").eq("owner_id",user.id).maybeSingle()
 ]);
 const present=(attendance||[]).filter(row=>row.status==="present").length;
 const late=(attendance||[]).filter(row=>row.status==="late").length;
 const absent=(attendance||[]).filter(row=>row.status==="absent").length;
 const marked=present+late+absent;
 const metric="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900";
 const links=[
  ["Batches & students","Manage class groups, enrolments and parent contacts","/admin/batches"],
  ["Attendance","Record attendance, combine batches and cancel classes","/admin/attendance"],
  ["Payments","Record payments and share receipts","/admin/payments"],
  ["Tests & results","Create tests, enter marks and share results","/admin/tests"],
  ["Announcements","Prepare messages for parents on WhatsApp","/admin/announcements"],
  ["Settings","Update coaching details and contact number","/admin/settings"]
 ];
 return <main className="min-h-screen px-5 pb-24 pt-8 sm:px-8"><div className="mx-auto max-w-5xl">
  <header className="flex items-center justify-between gap-4"><div className="flex items-center gap-3"><BrandLogo name={settings?.coaching_name||"Your coaching class"}/><div className="hidden sm:block"><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600">Teacher workspace</p><p className="text-sm text-slate-500">{settings?.teacher_name||"Teacher dashboard"}</p></div></div><form action="/auth/signout" method="post"><button className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">Sign out</button></form></header>
  <section className="mt-8"><p className="section-eyebrow">AT A GLANCE</p><h1 className="mt-2 text-2xl font-extrabold tracking-tight">Dashboard</h1><div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
   <div className="rounded-3xl bg-gradient-to-br from-indigo-700 to-indigo-950 p-5 text-white shadow-lg"><p className="text-sm font-medium text-indigo-200">Active batches</p><p className="mt-3 text-4xl font-black">{batchError?"—":batches??0}</p></div>
   <div className={metric}><p className="text-sm font-medium text-slate-500">Active students</p><p className="mt-3 text-4xl font-black">{studentError?"—":studentCount??0}</p></div>
   <div className={metric}><p className="text-sm font-medium text-slate-500">Today's attendance</p><p className="mt-3 text-3xl font-black">{attendanceError?"—":marked+"/"+(studentCount??0)}</p><p className="mt-1 text-xs text-slate-400">{present} present · {late} late · {absent} absent</p></div>
  </div>{!attendanceError&&marked===0&&<p className="mt-3 text-xs text-slate-500">No attendance has been recorded today.</p>}</section>
  <div className="mt-10"><p className="section-eyebrow">QUICK ACCESS</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight">Manage your class</h2></div>
  <div className="mt-5 grid gap-3 sm:grid-cols-2">{links.map(([title,desc,url])=><Link key={url} href={url} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between"><h3 className="font-bold">{title}</h3><span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-lg font-semibold text-indigo-700">↗</span></div><p className="mt-3 text-sm leading-6 text-slate-500">{desc}</p></Link>)}</div>
  <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
 </div></main>;
}

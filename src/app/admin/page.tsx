import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import BrandLogo from "@/components/brand-logo";

export const dynamic = "force-dynamic";
const todayInIndia = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const money = (amount: number) => "₹" + amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default async function AdminHome() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const today = todayInIndia();
  const [{ data: batches, error: batchError }, { data: students, error: studentError }, { data: attendance, error: attendanceError }, { data: payments, error: paymentError }, { data: settings }] = await Promise.all([
    supabase.from("batches").select("id,name,class_level,start_time,end_time,whatsapp_group_url").eq("status", "active").order("class_level").order("start_time"),
    supabase.from("students").select("id,name,batch_id").order("name"),
    supabase.from("attendance").select("student_id,status").eq("date", today),
    supabase.from("payments").select("id,student_id,amount,label,confirmed_at,created_at").order("confirmed_at", { ascending: false }).limit(5),
    supabase.from("settings").select("coaching_name,tagline").maybeSingle()
  ]);
  const batchRows = batches || [];
  const studentRows = students || [];
  const attendanceRows = attendance || [];
  const paymentRows = payments || [];
  const present = attendanceRows.filter((row) => row.status === "present" || row.status === "late").length;
  const absent = attendanceRows.filter((row) => row.status === "absent").length;
  const marked = present + absent;
  const percentage = studentRows.length ? Math.round(present / studentRows.length * 100) : 0;
  const unlinked = batchRows.filter((batch) => !batch.whatsapp_group_url).length;
  const paymentStudentIds = Array.from(new Set(paymentRows.map((payment) => payment.student_id)));
  const paymentStudents = paymentStudentIds.length ? await supabase.from("students").select("id,name").in("id", paymentStudentIds) : { data: [] };
  const names = new Map((paymentStudents.data || []).map((student) => [student.id, student.name]));
  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening";
  const metric = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900";

  return <main className="min-h-screen px-4 pb-12 pt-7 sm:px-7 sm:pt-9"><div className="mx-auto max-w-5xl">
    <header className="flex items-center justify-between gap-3"><BrandLogo name={settings?.coaching_name || "MV²"}/><form action="/auth/signout" method="post"><button className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">Sign out</button></form></header>
    <section className="mt-8"><p className="section-eyebrow">TEACHER WORKSPACE</p><h1 className="mt-2 text-3xl font-black tracking-tight">{greeting}.</h1><p className="mt-1 text-sm text-slate-500">{settings?.tagline || "Your class at a glance."}</p></section>
    <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className={metric}><p className="text-xs font-bold text-slate-500">Active batches</p><p className="mt-2 text-3xl font-black">{batchError ? "—" : batchRows.length}</p></div>
      <div className={metric}><p className="text-xs font-bold text-slate-500">Students</p><p className="mt-2 text-3xl font-black">{studentError ? "—" : studentRows.length}</p></div>
      <div className={metric}><p className="text-xs font-bold text-slate-500">Groups without a link</p><Link href="/admin/batches" className="mt-2 block text-3xl font-black text-amber-600">{batchRows.length ? unlinked : 0}</Link></div>
      <div className={metric}><p className="text-xs font-bold text-slate-500">Attendance marked today</p><p className="mt-2 text-3xl font-black">{attendanceError ? "—" : marked}</p><p className="mt-1 text-xs text-slate-500">{present} present · {absent} absent</p></div>
    </section>
    <section className="mt-6 grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
      <article className={metric}><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Today</p><h2 className="mt-1 text-lg font-extrabold">Attendance</h2></div><Link href="/admin/attendance" className="text-xs font-bold text-indigo-600">Open register →</Link></div><div className="mt-5 flex items-center gap-5"><svg viewBox="0 0 120 120" className="h-32 w-32 shrink-0" role="img" aria-label={percentage + " percent attendance"}><circle cx="60" cy="60" r="48" fill="none" stroke="currentColor" strokeWidth="10" className="text-slate-100 dark:text-slate-800"/><circle cx="60" cy="60" r="48" fill="none" stroke="#16a34a" strokeWidth="10" strokeLinecap="round" strokeDasharray={percentage * 3.0159 + " 301.59"} transform="rotate(-90 60 60)"/><text x="60" y="58" textAnchor="middle" className="fill-slate-900 text-2xl font-black dark:fill-white">{percentage}%</text><text x="60" y="75" textAnchor="middle" className="fill-slate-500 text-[8px]">ATTENDED</text></svg><div><p className="text-2xl font-black">{present} / {studentRows.length}</p><p className="mt-1 text-xs leading-5 text-slate-500">Present or late out of all students. Cancelled classes do not count as absences.</p>{marked === 0 && <p className="mt-2 text-xs font-semibold text-amber-600">No attendance recorded yet today.</p>}</div></div></article>
      <article className={metric}><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Latest activity</p><h2 className="mt-1 text-lg font-extrabold">Recent payments</h2></div><Link href="/admin/payments" className="text-xs font-bold text-indigo-600">View all →</Link></div>{paymentError ? <p className="mt-4 text-sm text-rose-600">Could not load payments.</p> : paymentRows.length ? <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">{paymentRows.map((payment) => <div key={payment.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-bold">{names.get(payment.student_id) || "Student"}</p><p className="text-xs text-slate-500">{payment.label} · {new Date(payment.confirmed_at || payment.created_at).toLocaleDateString("en-IN")}</p></div><p className="shrink-0 text-sm font-extrabold text-emerald-700">{money(Number(payment.amount))}</p></div>)}</div> : <p className="mt-5 rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">No payments recorded yet.</p>}</article>
    </section>
    <section className="mt-8"><div className="flex items-end justify-between gap-3"><div><p className="section-eyebrow">YOUR CLASS</p><h2 className="mt-1 text-xl font-extrabold">Active batches</h2></div><Link href="/admin/batches" className="text-xs font-bold text-indigo-600">Manage batches →</Link></div>{batchRows.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{batchRows.map((batch) => <article key={batch.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">Class {batch.class_level}</p><h3 className="mt-1 text-lg font-black">{batch.name}</h3><p className="mt-1 text-sm text-slate-500">{String(batch.start_time).slice(0,5)} – {String(batch.end_time).slice(0,5)}</p><p className="mt-2 text-xs font-semibold">{batch.whatsapp_group_url ? <span className="text-emerald-700">Group linked</span> : <Link href={"/admin/batches?edit=" + batch.id} className="text-amber-600">Add group link</Link>}</p></article>)}</div> : <div className="mt-4 rounded-2xl border border-dashed p-8 text-center"><p className="font-bold">No batches yet</p><p className="mt-1 text-sm text-slate-500">Create your first batch to get started.</p><Link href="/admin/batches" className={primaryButton}>Create a batch</Link></div>}</section>
    <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
  </div></main>;
}

const primaryButton = "mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white";

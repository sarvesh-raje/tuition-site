import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const inr = (value: number) => "₹" + value.toLocaleString("en-IN", { maximumFractionDigits: 0 });
const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const monthStartInIndia = () => todayInIndia().slice(0, 7) + "-01";
const nextMonthStart = (value: string) => new Date(Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)), 1)).toISOString().slice(0, 10);

export default async function AdminHome() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const today = todayInIndia();
  const monthStart = monthStartInIndia();
  const [{ count: batches, error: batchError }, { count: studentCount, error: studentError }, { data: installments, error: installmentError }, { data: payments, error: paymentError }, { data: attendance, error: attendanceError }, { data: settings }] = await Promise.all([
    supabase.from("batches").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("students").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("fee_installments").select("student_id,amount").gte("due_date", monthStart).lt("due_date", nextMonthStart(monthStart)),
    supabase.from("payments").select("student_id,amount").eq("month", monthStart),
    supabase.from("attendance").select("status").eq("date", today),
    supabase.from("settings").select("coaching_name,teacher_name").eq("owner_id", user.id).maybeSingle()
  ]);

  const dueByStudent = new Map<string, number>();
  for (const installment of installments || []) dueByStudent.set(installment.student_id, (dueByStudent.get(installment.student_id) || 0) + Number(installment.amount || 0));
  const paidByStudent = new Map<string, number>();
  for (const payment of payments || []) paidByStudent.set(payment.student_id, (paidByStudent.get(payment.student_id) || 0) + Number(payment.amount || 0));
  const pendingFees = Array.from(dueByStudent.entries()).reduce((total, [studentId, due]) => total + Math.max(0, due - (paidByStudent.get(studentId) || 0)), 0);
  const present = (attendance || []).filter((row) => row.status === "present").length;
  const late = (attendance || []).filter((row) => row.status === "late").length;
  const absent = (attendance || []).filter((row) => row.status === "absent").length;
  const marked = present + late + absent;
  const metricCard = "rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900";
  const links = [
    ["Batches & students", "Manage batches, enrolments and parent contacts", "/admin/batches"],
    ["Attendance", "Record today's attendance and review history", "/admin/attendance"],
    ["Tests & results", "Create tests, enter marks and share results", "/admin/tests"],
    ["Announcements", "Send a batch announcement to parents on WhatsApp", "/admin/announcements"],
    ["Fees", "Set fee plans, record payments and review dues", "/admin/fees"],
    ["Settings", "Update coaching details and contact number", "/admin/settings"]
  ];

  return (
    <main className="min-h-screen px-5 pb-24 pt-8 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3"><span className="brand-mark">mv<sup>2</sup></span><div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600">Teacher workspace</p><h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white">{settings?.coaching_name || "Your coaching class"}</h1><p className="mt-0.5 text-sm text-slate-500">{settings?.teacher_name || "Teacher dashboard"}</p></div></div>
          <form action="/auth/signout" method="post"><button className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-rose-200 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">Sign out</button></form>
        </header>

        <section className="mt-8">
          <div className="flex items-end justify-between gap-3"><div><p className="section-eyebrow">AT A GLANCE</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">Dashboard</h2></div><span className="text-xs font-semibold text-slate-400">Today · This month</span></div>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-3xl bg-gradient-to-br from-indigo-700 to-indigo-950 p-5 text-white shadow-lg shadow-indigo-900/10"><p className="text-sm font-medium text-indigo-200">Active batches</p><p className="mt-3 text-4xl font-black">{batchError ? "—" : batches ?? 0}</p><p className="mt-1 text-xs text-indigo-200">Currently running</p></div>
            <div className={metricCard}><p className="text-sm font-medium text-slate-500 dark:text-slate-400">Active students</p><p className="mt-3 text-4xl font-black text-slate-950 dark:text-white">{studentError ? "—" : studentCount ?? 0}</p><p className="mt-1 text-xs text-slate-400">Currently enrolled</p></div>
            <div className={metricCard}><p className="text-sm font-medium text-slate-500 dark:text-slate-400">Fees pending</p><p className="mt-3 text-3xl font-black text-amber-600">{paymentError || installmentError ? "—" : inr(pendingFees)}</p><p className="mt-1 text-xs text-slate-400">Outstanding this month</p></div>
            <div className={metricCard}><p className="text-sm font-medium text-slate-500 dark:text-slate-400">Today's attendance</p><p className="mt-3 text-3xl font-black text-slate-950 dark:text-white">{attendanceError ? "—" : marked + "/" + (studentCount ?? 0)}</p><p className="mt-1 text-xs text-slate-400">{present} present · {late} late · {absent} absent</p></div>
          </div>
          {!paymentError && !installmentError && !(installments || []).length && <p className="mt-3 text-xs text-slate-500">No fee installments are due this month.</p>}
          {!attendanceError && marked === 0 && <p className="mt-3 text-xs text-slate-500">No attendance has been recorded today.</p>}
        </section>

        <div className="mt-10 flex items-end justify-between"><div><p className="section-eyebrow">QUICK ACCESS</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">Manage your class</h2></div><span className="text-xs font-medium text-slate-400">Your workspace</span></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">{links.map(([title, desc, url]) => <Link key={url} href={url} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between"><h3 className="font-bold text-slate-900 dark:text-white">{title}</h3><span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-lg font-semibold text-indigo-700 transition group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950 dark:text-indigo-300">↗</span></div><p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">{desc}</p></Link>)}</div>
        <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400 dark:border-slate-800">Designed &amp; created by Sarvesh Raje</footer>
      </div>
    </main>
  );
}

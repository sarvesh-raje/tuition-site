import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ReportActions from "./report-actions";
import BrandLogo from "@/components/brand-logo";

export const dynamic = "force-dynamic";

type Result = { test_name: string; test_date: string; max_marks: number; marks: number | null; absent: boolean; percentage: number | null; batch_rank: number | null; overall_rank: number | null };
export default async function ReportCardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_report_card", { p_token: token });
  if (error || !data) notFound();
  const report = data as { student_name: string; enrolment_id: string; batch_name: string | null; class_level: number | null; coaching_name: string | null; tagline: string | null; address: string | null; results: Result[] };
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 print:bg-white print:p-0 print:text-black"><article className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 print:max-w-none print:rounded-none print:border-0 print:p-8 print:shadow-none print:dark:bg-white">
    <header className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-700 print:border-slate-300"><div className="flex items-center gap-3"><BrandLogo name={report.coaching_name || "MV²"}/><p className="text-xs text-slate-500">{report.tagline || "Student report card"}</p></div><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700 print:bg-slate-100 print:text-black">REPORT CARD</span></header>
    <section className="py-6"><h1 className="text-2xl font-black">Student performance</h1><div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800 print:bg-slate-50"><div><p className="text-xs text-slate-500">Student</p><p className="mt-1 font-bold">{report.student_name}</p></div><div><p className="text-xs text-slate-500">Enrolment ID</p><p className="mt-1 font-bold">{report.enrolment_id}</p></div><div><p className="text-xs text-slate-500">Class / Batch</p><p className="mt-1 font-bold">{report.class_level ? "Class " + report.class_level : ""} {report.batch_name || ""}</p></div></div></section>
    <section><h2 className="mb-3 text-lg font-extrabold">Test results</h2>{report.results?.length ? <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="py-3 pr-3">Test</th><th className="py-3 pr-3">Date</th><th className="py-3 pr-3">Marks</th><th className="py-3 pr-3">Percentage</th><th className="py-3">Batch / overall</th></tr></thead><tbody>{report.results.map((item,index)=><tr key={index} className="border-b border-slate-100 dark:border-slate-800 print:border-slate-200"><td className="py-3 pr-3 font-semibold">{item.test_name}</td><td className="py-3 pr-3">{item.test_date}</td><td className="py-3 pr-3">{item.absent ? "Absent" : item.marks + " / " + item.max_marks}</td><td className="py-3 pr-3">{item.percentage === null ? "—" : item.percentage.toFixed(1) + "%"}</td><td className="py-3">{item.batch_rank ?? "—"} / {item.overall_rank ?? "—"}</td></tr>)}</tbody></table></div> : <p className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">No test results have been recorded yet.</p>}</section>
    {report.address && <p className="mt-6 text-xs text-slate-500">{report.address}</p>}<footer className="mt-10 border-t border-slate-200 pt-5 text-center text-xs text-slate-400 print:border-slate-300">Designed &amp; created by Sarvesh Raje</footer><div className="mt-5 print:hidden"><ReportActions/></div>
  </article></main>;
}

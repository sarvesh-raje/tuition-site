import { notFound } from "next/navigation";
import ReceiptActions from "./receipt-actions";
import BrandLogo from "@/components/brand-logo";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment receipt" };
type Receipt = { receipt_number:string; student_name:string; enrolment_id:string; batch_name:string|null; class_level:number|null; amount:number; label:string; method:string; note:string|null; confirmed_at:string; coaching_name:string; address:string|null };
const money=(n:number)=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
const paidDate=(value:string)=>{const parts=value.slice(0,10).split("-");return parts.length===3?parts[2]+"/"+parts[1]:value;};
export default async function PublicReceipt({params}:{params:Promise<{token:string}>}) {
 const {token}=await params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) notFound();
 const supabase=await createClient();
 const {data,error}=await supabase.rpc("get_receipt",{p_token:token});
 if(error||!data) notFound();
 const receipt=data as Receipt;
 return <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-14"><article className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 print:max-w-none print:border-0 print:p-0 print:shadow-none">
  <div className="border-b border-dashed pb-6"><BrandLogo name={receipt.coaching_name} size="large"/><p className="mt-4 text-sm text-slate-500">Payment receipt</p><div className="mt-4 inline-flex rotate-[-7deg] rounded-lg border-4 border-emerald-600 px-4 py-1.5 text-xl font-black tracking-[.2em] text-emerald-700">PAID</div></div>
  <div className="py-7"><p className="text-xs font-bold uppercase tracking-widest text-slate-400">Receipt number</p><p className="mt-1 text-lg font-extrabold">{receipt.receipt_number}</p><p className="mt-5 text-4xl font-black text-indigo-800">{money(receipt.amount)}</p><p className="mt-1 text-sm text-slate-500">Payment received</p></div>
  <dl className="divide-y rounded-2xl bg-slate-50 px-4"><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Student</dt><dd className="text-right text-sm font-bold">{receipt.student_name}<span className="block text-xs font-medium text-slate-500">{receipt.enrolment_id}</span></dd></div><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Batch</dt><dd className="text-right text-sm font-bold">{receipt.batch_name||"—"}{receipt.class_level ? <span className="block text-xs font-medium text-slate-500">Class {receipt.class_level}</span> : null}</dd></div><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Label</dt><dd className="text-right text-sm font-bold">{receipt.label}</dd></div><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Method</dt><dd className="text-right text-sm font-bold">{receipt.method}</dd></div><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Date</dt><dd className="text-right text-sm font-bold">{paidDate(receipt.confirmed_at)}</dd></div>{receipt.note&&<div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Note</dt><dd className="text-right text-sm font-bold">{receipt.note}</dd></div>}</dl>
  <p className="mt-7 text-center text-sm leading-6 text-slate-500">Thank you. This receipt confirms the payment received by {receipt.coaching_name}.</p><ReceiptActions/><footer className="mt-8 border-t pt-5 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
 </article></main>;
}

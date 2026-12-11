import { notFound } from "next/navigation";
import ReceiptActions from "./receipt-actions";
import BrandLogo from "@/components/brand-logo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment receipt" };
type Receipt = { receipt_number:string; student_name:string; batch_name:string|null; amount:number; label:string; method:string; note:string|null; date:string; coaching_name:string };
const money=(n:number)=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
const paidDate=(value:string)=>new Date(value).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric",timeZone:"Asia/Kolkata"});
export default async function PublicReceipt({params}:{params:Promise<{token:string}>}) {
 const {token}=await params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) notFound();
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL; const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!base||!key) notFound();
 const response=await fetch(base+"/rest/v1/rpc/get_public_receipt",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({p_token:token}),cache:"no-store"});
 if(!response.ok) notFound();
 const receipt=await response.json() as Receipt|null; if(!receipt) notFound();
 return <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-14"><article className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 print:max-w-none print:border-0 print:p-0 print:shadow-none">
  <div className="border-b border-dashed pb-6"><BrandLogo name={receipt.coaching_name} size="large"/><p className="mt-4 text-sm text-slate-500">Payment receipt</p></div>
  <div className="py-7"><p className="text-xs font-bold uppercase tracking-widest text-slate-400">Receipt number</p><p className="mt-1 text-lg font-extrabold">{receipt.receipt_number}</p><p className="mt-5 text-4xl font-black text-indigo-800">{money(receipt.amount)}</p><p className="mt-1 text-sm text-slate-500">Payment received</p></div>
  <dl className="divide-y rounded-2xl bg-slate-50 px-4"><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Student</dt><dd className="text-right text-sm font-bold">{receipt.student_name}</dd></div><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Batch</dt><dd className="text-right text-sm font-bold">{receipt.batch_name||"—"}</dd></div><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Label</dt><dd className="text-right text-sm font-bold">{receipt.label}</dd></div><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Method</dt><dd className="text-right text-sm font-bold">{receipt.method}</dd></div><div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Date</dt><dd className="text-right text-sm font-bold">{paidDate(receipt.date)}</dd></div>{receipt.note&&<div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Note</dt><dd className="text-right text-sm font-bold">{receipt.note}</dd></div>}</dl>
  <p className="mt-7 text-center text-sm leading-6 text-slate-500">Thank you. This receipt confirms the payment received by {receipt.coaching_name}.</p><ReceiptActions/><footer className="mt-8 border-t pt-5 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
 </article></main>;
}

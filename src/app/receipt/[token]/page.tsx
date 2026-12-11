import { notFound } from "next/navigation";
import ReceiptActions from "./receipt-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment receipt" };

type Receipt = {
  receipt_number: string;
  student_name: string;
  batch_name: string;
  amount: number;
  month: string;
  paid_at: string;
  coaching_name: string;
};

const money = (value: number) => "₹" + Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const monthName = (value: string) => new Date(value.slice(0, 10) + "T12:00:00").toLocaleDateString("en-IN", { month: "long" });
const paidDate = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "Asia/Kolkata" });

export default async function PublicReceipt({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) notFound();

  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!baseUrl || !publishableKey) notFound();

  const response = await fetch(`${baseUrl}/functions/v1/public-receipt?token=${encodeURIComponent(token)}`, {
    headers: { apikey: publishableKey },
    cache: "no-store",
  });
  if (!response.ok) notFound();
  const receipt = await response.json() as Receipt;

  return <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 sm:py-14">
    <article className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 print:max-w-none print:border-0 print:p-0 print:shadow-none">
      <div className="flex items-start justify-between gap-4 border-b border-dashed border-slate-200 pb-6">
        <div><span className="brand-mark">mv<sup>2</sup></span><h1 className="mt-4 text-2xl font-black tracking-tight text-slate-950">{receipt.coaching_name}</h1><p className="mt-1 text-sm text-slate-500">Payment receipt</p></div>
        <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">PAID</span>
      </div>
      <div className="py-7"><p className="text-xs font-bold uppercase tracking-[.16em] text-slate-400">Receipt number</p><p className="mt-1 text-lg font-extrabold tracking-wide text-slate-900">{receipt.receipt_number}</p><p className="mt-5 text-4xl font-black tracking-tight text-indigo-800">{money(Number(receipt.amount))}</p><p className="mt-1 text-sm text-slate-500">Payment received</p></div>
      <dl className="divide-y divide-slate-100 rounded-2xl bg-slate-50 px-4">
        <div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Student</dt><dd className="text-right text-sm font-bold text-slate-900">{receipt.student_name}</dd></div>
        <div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Batch</dt><dd className="text-right text-sm font-bold text-slate-900">{receipt.batch_name}</dd></div>
        <div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Fee month</dt><dd className="text-right text-sm font-bold text-slate-900">{monthName(receipt.month)}</dd></div>
        <div className="flex justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Payment date</dt><dd className="text-right text-sm font-bold text-slate-900">{paidDate(receipt.paid_at)}</dd></div>
      </dl>
      <p className="mt-7 text-center text-sm leading-6 text-slate-500">Thank you. This receipt confirms that the payment has been received by {receipt.coaching_name}.</p>
      <ReceiptActions />
      <footer className="mt-8 border-t border-slate-200 pt-5 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
    </article>
  </main>;
}

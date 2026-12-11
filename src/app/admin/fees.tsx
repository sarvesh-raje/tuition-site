"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { confirmFeePayment } from "./actions";

type Row = Record<string, any>;
const field = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100";
const label = "block text-xs font-bold text-slate-600";
const button = "rounded-xl bg-indigo-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50";
const money = (value: number) => "₹" + value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const monthTitle = (month: string) => new Date(month + "T12:00:00").toLocaleDateString("en-IN", { month: "long" });
const monthStep = (month: string, amount: number) => {
  const date = new Date(month + "T12:00:00");
  date.setMonth(date.getMonth() + amount);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-01";
};
const digits = (value: string) => value.replace(/\D/g, "");
const whatsappNumber = (value: string) => { const number = digits(value); return number.length === 10 ? "91" + number : number; };

export default function FeesManagement({ batches, students, payments, settings, initialMonth }: {
  batches: Row[]; students: Row[]; payments: Row[]; settings: Row | null; initialMonth: string;
}) {
  const router = useRouter();
  const [month, setMonth] = useState(initialMonth);
  const [batchId, setBatchId] = useState("all");
  const [selected, setSelected] = useState<Row | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [receiptToken, setReceiptToken] = useState("");
  const [receiptStudent, setReceiptStudent] = useState<Row | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeBatches = batches.filter((batch) => batch.status === "active");
  const rows = useMemo(() => students
    .filter((student) => student.is_active !== false && student.batch_id)
    .filter((student) => batchId === "all" || student.batch_id === batchId)
    .flatMap((student) => {
      const batch = batches.find((item) => item.id === student.batch_id && item.status === "active");
      if (!batch || Number(batch.monthly_fee) <= 0) return [];
      const studentPayments = payments.filter((payment) => payment.student_id === student.id && String(payment.month).slice(0, 10) === month);
      const collected = studentPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
      const latestPayment = studentPayments[0] ?? null;
      const fee = Number(batch.monthly_fee || 0);
      return [{ student, batch, fee, collected, balance: Math.max(0, fee - collected), paid: fee > 0 && collected >= fee, latestPayment }];
    }), [students, batches, payments, month, batchId]);

  const collectedTotal = rows.reduce((sum, row) => sum + row.collected, 0);
  const paidRows = rows.filter((row) => row.paid);
  const pendingRows = rows.filter((row) => !row.paid);
  const coachingName = settings?.coaching_name || "Coaching";
  const teacherPhoneRaw = settings?.teacher_phone || "";

  function reminderLink(row: Row) {
    const parent = row.student.parent_name || "Parent";
    const text = `Namaste ${parent}, ${row.student.name}'s fee of ${money(row.fee)} for ${monthTitle(month)} is pending. Please pay to ${teacherPhoneRaw} and tell us on WhatsApp. - ${coachingName}`;
    return `https://wa.me/${whatsappNumber(row.student.parent_phone || "")}?text=${encodeURIComponent(text)}`;
  }

  function receiptLink(token: string, student: Row) {
    const url = `${window.location.origin}/receipt/${token}`;
    const text = `Namaste, ${student.name}'s fee receipt from ${coachingName}: ${url}`;
    return `https://wa.me/${whatsappNumber(student.parent_phone || "")}?text=${encodeURIComponent(text)}`;
  }

  function openConfirm(row: Row) {
    setSelected(row); setAmount(String(row.balance > 0 ? row.balance : row.fee));
    setMethod("Cash"); setNote(""); setError(""); setNotice(""); setReceiptToken(""); setReceiptStudent(null);
  }

  function submitPayment(formData: FormData) {
    setError("");
    startTransition(async () => {
      try {
        const token = await confirmFeePayment(formData);
        setReceiptToken(token);
        setReceiptStudent(selected?.student ?? null);
        setNotice("Payment confirmed. The receipt is ready to share.");
        setSelected(null);
        router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not confirm payment.");
      }
    });
  }

  return <main className="min-h-screen px-5 pb-20 pt-7 sm:px-8"><div className="mx-auto max-w-5xl"><header className="flex items-center justify-between gap-3"><Link href="/admin" className="flex items-center gap-3"><span className="brand-mark">mv<sup>2</sup></span><span><span className="block text-sm font-extrabold text-slate-950">mv²</span><span className="block text-[10px] font-bold tracking-widest text-slate-400">TEACHER WORKSPACE</span></span></Link><Link href="/admin" className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600">← Dashboard</Link></header><div className="mt-9"><p className="section-eyebrow">MANAGEMENT</p><h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">Fees &amp; payments</h1><p className="mt-2 text-sm text-slate-500">Track monthly collections and confirm money received by the teacher.</p></div><nav className="mt-6 flex gap-2 overflow-x-auto pb-2">{[["batches","Batches"],["students","Students"],["attendance","Attendance"],["fees","Fees"],["settings","Settings"]].map(([key,value])=><Link key={key} href={"/admin/"+key} className={"shrink-0 rounded-full px-4 py-2 text-xs font-bold "+(key==="fees"?"bg-indigo-700 text-white":"border border-slate-200 bg-white text-slate-600")}>{value}</Link>)}</nav><section className="mt-6 space-y-5">
    <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><p className="section-eyebrow">MONTHLY COLLECTION</p><h2 className="mt-2 text-2xl font-black text-slate-950">{monthTitle(month)}</h2><p className="mt-1 text-sm text-slate-500">Review fees batch by batch. Only confirmed payments count as collected.</p></div>
        <div className="flex items-center gap-2"><button type="button" aria-label="Previous month" onClick={() => { setMonth(monthStep(month, -1)); setReceiptToken(""); }} className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 text-lg font-bold text-slate-700">‹</button><button type="button" aria-label="Next month" onClick={() => { setMonth(monthStep(month, 1)); setReceiptToken(""); }} className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 text-lg font-bold text-slate-700">›</button></div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl bg-indigo-50 p-4"><p className="text-xs font-bold text-indigo-600">Collected</p><p className="mt-2 text-xl font-black text-indigo-950">{money(collectedTotal)}</p></div>
        <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-700">Paid</p><p className="mt-2 text-2xl font-black text-emerald-950">{paidRows.length}</p></div>
        <div className="rounded-2xl bg-amber-50 p-4"><p className="text-xs font-bold text-amber-700">Pending</p><p className="mt-2 text-2xl font-black text-amber-950">{pendingRows.length}</p></div>
        <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">Students</p><p className="mt-2 text-2xl font-black text-slate-950">{rows.length}</p></div>
      </div>
      <label className={"mt-5 block max-w-sm " + label}>Filter by batch<select value={batchId} onChange={(event) => setBatchId(event.target.value)} className={field}><option value="all">All active batches</option>{activeBatches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name} · Class {batch.class_level}</option>)}</select></label>
    </div>

    {notice && <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-sm font-semibold text-emerald-800">{notice}</p>{receiptToken && receiptStudent && whatsappNumber(receiptStudent.parent_phone || "") && <button type="button" className="mt-3 inline-flex rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white" onClick={() => window.open(receiptLink(receiptToken, receiptStudent), "_blank", "noopener,noreferrer")}>Send receipt on WhatsApp ↗</button>}{receiptToken && receiptStudent && !digits(receiptStudent.parent_phone || "") && <p className="mt-2 text-xs text-emerald-800">Add a parent phone number to send the receipt.</p>}</div>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</p>}

    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-3xl border border-amber-200 bg-white p-5">
        <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold text-slate-950">Pending</h2><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">{pendingRows.length}</span></div>
        <div className="mt-4 space-y-3">{pendingRows.length ? pendingRows.map((row) => <article key={row.student.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-bold text-slate-900">{row.student.name}</h3><p className="mt-1 text-xs text-slate-500">{row.batch.name} · Class {row.batch.class_level}</p><p className="mt-2 text-sm font-bold text-slate-800">{money(row.balance)} due</p>{row.collected > 0 && <p className="mt-1 text-xs text-slate-500">{money(row.collected)} received so far</p>}</div><span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-extrabold uppercase text-amber-800">{row.collected > 0 ? "Part paid" : "Pending"}</span></div>
          <div className="mt-4 grid grid-cols-2 gap-2"><a href={whatsappNumber(row.student.parent_phone || "") && digits(teacherPhoneRaw) ? reminderLink(row) : undefined} target="_blank" rel="noreferrer" aria-disabled={!digits(row.student.parent_phone || "") || !digits(teacherPhoneRaw)} className="rounded-xl border border-indigo-200 bg-white px-3 py-3 text-center text-xs font-bold text-indigo-700 aria-disabled:pointer-events-none aria-disabled:opacity-40">Remind ↗</a><button type="button" onClick={() => openConfirm(row)} className={button + " px-2 py-3 text-xs"}>Confirm payment</button></div>
          {(!digits(row.student.parent_phone || "") || !digits(teacherPhoneRaw)) && <p className="mt-2 text-[11px] text-slate-400">Add the parent and teacher phone numbers in their records/settings to send a reminder.</p>}
        </article>) : <p className="rounded-2xl border border-dashed border-slate-300 p-7 text-center text-sm text-slate-500">No pending fees for this batch and month.</p>}</div>
      </section>

      <section className="rounded-3xl border border-emerald-200 bg-white p-5">
        <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold text-slate-950">Paid</h2><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">{paidRows.length}</span></div>
        <div className="mt-4 space-y-3">{paidRows.length ? paidRows.map((row) => <article key={row.student.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">{row.student.name}</h3><p className="mt-1 text-xs text-slate-500">{row.batch.name} · Class {row.batch.class_level}</p><p className="mt-2 text-sm font-bold text-emerald-700">{money(row.collected)} received</p></div><span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold uppercase text-emerald-800">Paid</span></div>
          {row.latestPayment?.receipt_token && digits(row.student.parent_phone || "") && <button type="button" onClick={() => window.open(receiptLink(row.latestPayment.receipt_token, row.student), "_blank", "noopener,noreferrer")} className="mt-4 inline-flex rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-bold text-emerald-800">Send receipt on WhatsApp ↗</button>}
        </article>) : <p className="rounded-2xl border border-dashed border-slate-300 p-7 text-center text-sm text-slate-500">No payments confirmed for this batch and month.</p>}</div>
      </section>
    </div>

    {selected && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-payment-title">
      <form action={submitPayment} className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3"><div><p className="section-eyebrow">PAYMENT RECEIVED?</p><h2 id="confirm-payment-title" className="mt-1 text-xl font-extrabold text-slate-950">Confirm payment</h2><p className="mt-1 text-sm text-slate-500">{selected.student.name} · {selected.batch.name}</p></div><button type="button" onClick={() => setSelected(null)} className="rounded-lg px-2 py-1 text-sm font-bold text-slate-500">Close</button></div>
        <input type="hidden" name="student_id" value={selected.student.id}/><input type="hidden" name="month" value={month}/>
        <div className="mt-5 space-y-3"><label className={label}>Amount received (₹)<input name="amount" type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className={field}/></label><label className={label}>Payment method<select name="method" value={method} onChange={(event) => setMethod(event.target.value)} className={field}><option>Cash</option><option>Bank transfer</option><option>UPI (received separately)</option><option>Other</option></select></label><label className={label}>Note (optional)<textarea name="note" value={note} onChange={(event) => setNote(event.target.value)} rows={2} placeholder="Add a note if needed" className={field}/></label></div>
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">Only confirm after the money has reached the teacher. This creates the payment record and receipt.</p>
        <button disabled={isPending} className={button + " mt-5 w-full"}>{isPending ? "Confirming…" : "Confirm payment"}</button>
      </form>
    </div>}
    <footer className="border-t border-slate-200 pt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
  </section></div></main>;
}

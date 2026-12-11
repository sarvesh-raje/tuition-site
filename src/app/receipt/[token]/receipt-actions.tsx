"use client";

export default function ReceiptActions() {
  return <button type="button" onClick={() => window.print()} className="mt-7 w-full rounded-xl bg-indigo-700 px-5 py-4 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-800 print:hidden">Save as PDF</button>;
}

"use client";
export default function ReportActions() {
  return <button type="button" onClick={() => window.print()} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white">Save as PDF</button>;
}

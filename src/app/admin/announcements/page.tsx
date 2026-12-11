"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Batch = { id: string; name: string; class_level: number };
type Parent = { id: string; name: string; parent_name: string; parent_phone: string; enrolment_id: string };
const field = "mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const primary = "inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40";

function whatsappNumber(value: string) {
  const digits = (value || "").replace(/\\D/g, "");
  return digits.length === 10 ? "91" + digits : digits.length === 12 && digits.startsWith("91") ? digits : "";
}

export default function AnnouncementsPage() {
  const supabase = useMemo(() => createClient(), []);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState("");
  const [parents, setParents] = useState<Parent[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadBatches() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { window.location.assign("/login"); return; }
      const { data, error: loadError } = await supabase.from("batches").select("id,name,class_level").eq("status", "active").order("class_level").order("name");
      if (loadError) setError(loadError.message);
      setBatches((data || []) as Batch[]);
      setLoading(false);
    }
    void loadBatches();
  }, [supabase]);

  useEffect(() => {
    async function loadParents() {
      setParents([]);
      if (!batchId) return;
      const { data, error: loadError } = await supabase.from("students")
        .select("id,name,parent_name,parent_phone,enrolment_id")
        .eq("batch_id", batchId).eq("is_active", true).order("name");
      if (loadError) setError(loadError.message);
      setParents((data || []) as Parent[]);
    }
    void loadParents();
  }, [batchId, supabase]);

  const ready = parents.filter((parent) => whatsappNumber(parent.parent_phone));
  const missing = parents.length - ready.length;

  return <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7 sm:pt-9"><div className="mx-auto max-w-4xl">
    <header><a href="/admin" className="text-sm font-semibold text-indigo-600">← Teacher workspace</a><p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Parent communication</p><h1 className="mt-1 text-3xl font-black sm:text-4xl">Batch announcement</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Write once, then open WhatsApp separately for each parent.</p></header>
    {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <label className="block text-sm font-bold">Choose batch<select value={batchId} onChange={(e) => setBatchId(e.target.value)} className={field}><option value="">Select an active batch</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>Class {batch.class_level} · {batch.name}</option>)}</select></label>
      <label className="mt-5 block text-sm font-bold">Announcement message<textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Type the announcement for parents…" className={field + " resize-y py-3"}/></label>
      <p className="mt-2 text-xs text-slate-500">The same message will be prefilled for every parent. Nothing is sent until you tap Send in WhatsApp.</p>
    </section>
    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-extrabold">Parents in this batch</h2><p className="text-xs text-slate-500">{ready.length} ready to contact{missing ? " · " + missing + " missing a valid number" : ""}</p></div><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">{parents.length} students</span></div>
      {!batchId ? <p className="mt-5 rounded-xl border border-dashed border-slate-300 p-7 text-center text-sm text-slate-500 dark:border-slate-700">Choose a batch to see its parents.</p>
      : loading ? <p className="mt-5 text-sm text-slate-500">Loading batches…</p>
      : !parents.length ? <p className="mt-5 rounded-xl border border-dashed border-slate-300 p-7 text-center text-sm text-slate-500 dark:border-slate-700">No active students in this batch yet.</p>
      : <div className="mt-4 space-y-2">{parents.map((parent) => {
        const number = whatsappNumber(parent.parent_phone);
        const url = number && message.trim() ? "https://wa.me/" + number + "?text=" + encodeURIComponent(message.trim()) : "";
        return <div key={parent.id} className="flex flex-col gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-bold">{parent.parent_name || "Parent / guardian"} <span className="font-normal text-slate-500">· {parent.name}</span></p><p className="mt-1 text-xs text-slate-500">{parent.parent_phone || "No parent phone number"} · {parent.enrolment_id}</p></div>{url ? <a href={url} target="_blank" rel="noreferrer" className={primary}>Open WhatsApp ↗</a> : <button disabled className={primary}>{!number ? "Add phone number" : "Write message first"}</button>}</div>;
      })}</div>}
    </section>
    <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400 dark:border-slate-800">Designed &amp; created by Sarvesh Raje</footer>
  </div></main>;
}

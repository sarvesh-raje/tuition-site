"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Batch = { id: string; name: string; class_level: number; status: "active" | "archived" };
type Student = { id: string; name: string; enrolment_id: string; batch_id: string; parent_name?: string | null; parent_phone?: string | null };
type AttendanceStatus = "present" | "absent" | "late";
type HistoryItem = { date: string; status: AttendanceStatus };
type StudentHistory = { total: number; attended: number; percentage: number; items: HistoryItem[] };

const panel = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900";
const input = "mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const primary = "inline-flex min-h-12 items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200";
const localDateValue = (date = new Date()) => new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 10);
const displayDate = (value: string) => { const parts = value.split("-"); return parts.length === 3 ? parts[2] + "/" + parts[1] : value; };
const statusLabel = (status: AttendanceStatus) => status === "present" ? "Present" : status === "absent" ? "Absent" : "Late";

export default function AttendancePage() {
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState("");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [mode, setMode] = useState<"single" | "combined">("single");
  const [batchId, setBatchId] = useState("");
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [date, setDate] = useState(localDateValue());
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [history, setHistory] = useState<Record<string, StudentHistory>>({});
  const [coachingName, setCoachingName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showAbsenceReview, setShowAbsenceReview] = useState(false);
  const [absenceMessageId, setAbsenceMessageId] = useState("");
  const [showCancelReview, setShowCancelReview] = useState(false);
  const [cancelMessageId, setCancelMessageId] = useState("");
  const [cancelNote, setCancelNote] = useState("");
  const [showCancel, setShowCancel] = useState(false);

  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { window.location.assign("/login"); return; }
    setUserId(auth.user.id);
    const [{ data: batchRows, error: batchError }, { data: settings, error: settingsError }] = await Promise.all([
      supabase.from("batches").select("id,name,class_level,status").eq("status", "active").order("class_level").order("name"),
      supabase.from("settings").select("coaching_name").limit(1).maybeSingle()
    ]);
    if (batchError) setError(batchError.message); else setBatches((batchRows || []) as Batch[]);
    if (settingsError) setError(settingsError.message);
    setCoachingName(settings?.coaching_name?.trim() || "your coaching class");
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadBatches(); }, [loadBatches]);

  const effectiveBatchIds = mode === "single" ? (batchId ? [batchId] : []) : selectedBatchIds;
  const effectiveBatchKey = effectiveBatchIds.join(",");
  const loadRegister = useCallback(async () => {
    const batchIds = effectiveBatchKey ? effectiveBatchKey.split(",") : [];
    setStudents([]); setHistory({}); setMarks({});
    if (!batchIds.length) return;
    const { data: studentRows, error: studentError } = await supabase.from("students").select("id,name,enrolment_id,parent_name,parent_phone,batch_id").in("batch_id", batchIds).order("name");
    if (studentError) { setError(studentError.message); return; }
    const list = (studentRows || []) as Student[];
    setStudents(list);
    const ids = list.map((student) => student.id);
    if (!ids.length) return;
    const [{ data: historyRows, error: historyError }, { data: cancelledRows, error: daysError }] = await Promise.all([
      supabase.from("attendance").select("student_id,date,status").in("student_id", ids).order("date", { ascending: false }),
      supabase.from("class_days").select("batch_id,date").in("batch_id", effectiveBatchIds).eq("status", "cancelled")
    ]);
    if (historyError) { setError(historyError.message); return; }
    if (daysError) { setError(daysError.message); return; }
    const cancelled = new Set((cancelledRows || []).map((row) => row.batch_id + ":" + row.date));
    const grouped: Record<string, StudentHistory> = {};
    for (const student of list) {
      const items = ((historyRows || []) as Array<{ student_id: string; date: string; status: AttendanceStatus }>)
        .filter((item) => item.student_id === student.id && !cancelled.has(student.batch_id + ":" + item.date))
        .map((item) => ({ date: item.date, status: item.status }));
      const attended = items.filter((item) => item.status === "present" || item.status === "late").length;
      grouped[student.id] = { total: items.length, attended, percentage: items.length ? Math.round(attended / items.length * 100) : 0, items };
    }
    setHistory(grouped);
  }, [effectiveBatchKey, date, supabase]);

  useEffect(() => { void loadRegister(); }, [loadRegister]);

  function markStudent(studentId: string, status: AttendanceStatus) { setMarks((current) => ({ ...current, [studentId]: status })); }
  function markAllPresent() { setMarks(Object.fromEntries(students.map((student) => [student.id, "present" as const]))); }

  async function saveAttendance() {
    if (!effectiveBatchIds.length || !students.length) return;
    const marked = students.filter((student) => marks[student.id]);
    if (!marked.length) { setError("Mark at least one student before saving."); return; }
    setSaving(true); setError(""); setNotice("");
    const { error: dayError } = await supabase.from("class_days").upsert(effectiveBatchIds.map((id) => ({ owner_id: userId, batch_id: id, date, status: "held", note: null })), { onConflict: "batch_id,date" });
    if (dayError) { setSaving(false); setError(dayError.message); return; }
    const { error: attendanceError } = await supabase.from("attendance").upsert(marked.map((student) => ({ owner_id: userId, student_id: student.id, date, status: marks[student.id] })), { onConflict: "student_id,date" });
    if (attendanceError) { setSaving(false); setError(attendanceError.message); return; }

    const absentByBatch = new Map<string, string[]>();
    for (const student of marked.filter((item) => marks[item.id] === "absent")) {
      const names = absentByBatch.get(student.batch_id) ?? [];
      names.push(student.name);
      absentByBatch.set(student.batch_id, names);
    }
    let messageId = "";
    if (absentByBatch.size) {
      const { data: message, error: messageError } = await supabase.from("group_messages")
        .insert({ owner_id: userId, type: "absent", text: "Absent list · " + date })
        .select("id").single();
      if (messageError || !message) { setSaving(false); setError("Attendance saved, but the group message could not be prepared: " + (messageError?.message || "Unknown error")); return; }
      const targets = Array.from(absentByBatch.entries()).map(([batchId, names], position) => {
        const batch = batches.find((item) => item.id === batchId);
        const batchName = batch?.name || "Batch";
        return { owner_id: userId, group_message_id: message.id, batch_id: batchId, position, text: "Absent today (" + date + ") - " + batchName + ": " + names.join(", ") + ". - " + coachingName };
      });
      const { error: targetError } = await supabase.from("group_message_targets").insert(targets);
      if (targetError) { setSaving(false); setError("Attendance saved, but group targets could not be prepared: " + targetError.message); return; }
      messageId = message.id;
    }
    setSaving(false);
    setNotice("Attendance saved for " + marked.length + " students.");
    setAbsenceMessageId(messageId);
    setShowAbsenceReview(Boolean(messageId));
    await loadRegister();
  }

  async function cancelSelectedClasses() {
    if (!effectiveBatchIds.length) { setError("Choose at least one batch."); return; }
    setSaving(true); setError(""); setNotice("");
    const { error: dayError } = await supabase.from("class_days").upsert(effectiveBatchIds.map((id) => ({ owner_id: userId, batch_id: id, date, status: "cancelled", note: cancelNote.trim() || null })), { onConflict: "batch_id,date" });
    if (dayError) { setSaving(false); setError(dayError.message); return; }
    const selectedStudents = students.filter((student) => effectiveBatchIds.includes(student.batch_id));
    const ids = selectedStudents.map((student) => student.id);
    if (ids.length) {
      const { error: deleteError } = await supabase.from("attendance").delete().in("student_id", ids).eq("date", date);
      if (deleteError) { setSaving(false); setError("Cancellation saved, but same-day attendance could not be cleared: " + deleteError.message); return; }
    }
    const targetBatches = batches.filter((batch) => effectiveBatchIds.includes(batch.id));
    const { data: message, error: messageError } = await supabase.from("group_messages")
      .insert({ owner_id: userId, type: "cancelled", text: "Class cancellation · " + date })
      .select("id").single();
    if (messageError || !message) { setSaving(false); setError("Cancellation saved, but the group message could not be prepared: " + (messageError?.message || "Unknown error")); return; }
    const targets = targetBatches.map((batch, position) => ({
      owner_id: userId,
      group_message_id: message.id,
      batch_id: batch.id,
      position,
      text: "Today's class of " + batch.name + " is cancelled. - " + coachingName
    }));
    const { error: targetError } = await supabase.from("group_message_targets").insert(targets);
    if (targetError) { setSaving(false); setError("Cancellation saved, but group targets could not be prepared: " + targetError.message); return; }
    setSaving(false); setShowCancel(false); setCancelMessageId(message.id); setShowCancelReview(targets.length > 0);
    setNotice("Class cancellation recorded. Cancelled days are excluded from attendance percentages.");
    await loadRegister();
  }

  const selectedBatches = batches.filter((batch) => effectiveBatchIds.includes(batch.id));
  const markedCount = Object.keys(marks).filter((id) => students.some((student) => student.id === id)).length;
  const presentCount = students.filter((student) => marks[student.id] === "present").length;
  const absentCount = students.filter((student) => marks[student.id] === "absent").length;
  const lateCount = students.filter((student) => marks[student.id] === "late").length;

  return (
    <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7 sm:pt-9">
      <div className="mx-auto max-w-5xl">
        <header><Link href="/admin" className="text-sm font-semibold text-indigo-600">← Teacher workspace</Link><p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Daily records</p><h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Attendance</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Take attendance, combine batches and record cancelled classes.</p></header>
        {notice && <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</div>}
        {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>}
        <section className={panel + " mt-6"}>
          <div className="mb-4 flex flex-wrap gap-2"><button type="button" onClick={() => { setMode("single"); setSelectedBatchIds([]); setMarks({}); }} className={mode === "single" ? primary : secondary}>Single batch</button><button type="button" onClick={() => { setMode("combined"); setBatchId(""); setMarks({}); }} className={mode === "combined" ? primary : secondary}>Combined class</button></div>
          {mode === "single" ? <label className="block text-sm font-bold">Choose batch<select value={batchId} onChange={(event) => { setBatchId(event.target.value); setMarks({}); setError(""); }} className={input}><option value="">Select a batch</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>Class {batch.class_level} · {batch.name}</option>)}</select></label> : <div><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold">Select any batches to combine</p><button type="button" onClick={() => { setSelectedBatchIds(selectedBatchIds.length === batches.length ? [] : batches.map((batch) => batch.id)); setMarks({}); }} className={secondary}>{selectedBatchIds.length === batches.length ? "Clear all" : "Select all"}</button></div><div className="mt-3 grid gap-2 sm:grid-cols-2">{batches.map((batch) => <label key={batch.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-semibold dark:border-slate-700"><input type="checkbox" checked={selectedBatchIds.includes(batch.id)} onChange={(event) => { setSelectedBatchIds((ids) => event.target.checked ? [...ids, batch.id] : ids.filter((id) => id !== batch.id)); setMarks({}); }} /><span>Class {batch.class_level} · {batch.name}</span></label>)}</div></div>}
          <label className="mt-4 block text-sm font-bold">Attendance date<input type="date" value={date} max={localDateValue()} onChange={(event) => { setDate(event.target.value); setMarks({}); setError(""); }} className={input} /></label>
          {selectedBatches.length > 0 && <p className="mt-3 text-sm text-slate-500">{selectedBatches.length} batch(es) · {displayDate(date)}</p>}
        </section>
        {loading ? <div className="mt-6 animate-pulse rounded-2xl bg-white p-10 text-sm text-slate-400">Loading attendance…</div> : !effectiveBatchIds.length ? <div className={panel + " mt-6 text-center text-sm text-slate-500"}>Choose a batch to display its student register.</div> : students.length === 0 ? <div className={panel + " mt-6 text-center"}><h2 className="font-bold">No students in the selected batch(es)</h2><Link href="/admin/batches" className={"mt-4 " + primary}>Manage students</Link></div> : <>
          <section className="mt-6"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Student register</h2><p className="mt-1 text-xs text-slate-500">{presentCount} present · {absentCount} absent · {lateCount} late · {markedCount} of {students.length} marked</p></div><button type="button" onClick={markAllPresent} className={secondary}>✓ Mark all present</button></div>
            {selectedBatches.map((batch) => <div key={batch.id} className="mb-5"><h3 className="mb-2 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">Class {batch.class_level} · {batch.name}</h3><div className="space-y-3">{students.filter((student) => student.batch_id === batch.id).map((student) => <article key={student.id} className={panel + " p-4 sm:p-5"}><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h4 className="truncate font-extrabold">{student.name}</h4><p className="mt-1 text-xs text-slate-500">{student.enrolment_id} {student.parent_name ? "· " + student.parent_name : ""}</p></div><div className="grid grid-cols-3 gap-2 sm:w-[390px]">{(["present", "absent", "late"] as AttendanceStatus[]).map((status) => { const active = marks[student.id] === status; const style = status === "present" ? "border-emerald-500 bg-emerald-600 text-white" : status === "absent" ? "border-rose-500 bg-rose-600 text-white" : "border-amber-500 bg-amber-500 text-white"; return <button key={status} type="button" aria-pressed={active} onClick={() => markStudent(student.id, status)} className={"min-h-12 rounded-xl border px-2 text-xs font-extrabold " + (active ? style : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300")}>{statusLabel(status)}</button>; })}</div></div></article>)}</div></div>)}
            <div className="sticky bottom-3 z-10 mt-5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95"><p className="pl-2 text-xs font-semibold text-slate-500">{markedCount}/{students.length} marked</p><button type="button" onClick={() => void saveAttendance()} disabled={saving || !markedCount} className={primary}>{saving ? "Saving…" : "Save attendance"}</button></div>
          </section>
          <section className={panel + " mt-8"}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold">Class cancelled today</h2><p className="mt-1 text-xs text-slate-500">Applies to the currently selected batch or batches. Cancelled days are excluded from attendance totals.</p></div><button type="button" onClick={() => setShowCancel(!showCancel)} className={secondary}>{showCancel ? "Close" : "Cancel selected class(es)"}</button></div>{showCancel && <div className="mt-4"><label className="block text-sm font-semibold">Note (optional)<input value={cancelNote} onChange={(event) => setCancelNote(event.target.value)} placeholder="Reason for cancellation" className={input} /></label><button type="button" disabled={saving} onClick={() => void cancelSelectedClasses()} className={primary + " mt-3 w-full"}>{saving ? "Saving…" : "Confirm class cancellation"}</button></div>}</section>
          <section className="mt-8 grid gap-3 sm:grid-cols-2">{showAbsenceReview && <Link href={"/admin/messages?message_id=" + absenceMessageId} className={primary}>Send absent list to group(s)</Link>}{showCancelReview && <Link href={"/admin/messages?message_id=" + cancelMessageId} className={primary}>Notify cancellation</Link>}</section>
          <section className="mt-10"><div className="mb-4"><h2 className="text-xl font-extrabold">Student attendance history</h2><p className="mt-1 text-sm text-slate-500">Present and Late count as attended. Cancelled days are excluded.</p></div><div className="space-y-3">{students.map((student) => { const summary = history[student.id] || { total: 0, attended: 0, percentage: 0, items: [] }; return <details key={student.id} className={panel}><summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3"><div><p className="font-extrabold">{student.name}</p><p className="mt-1 text-xs text-slate-500">{summary.attended} attended of {summary.total} recorded classes</p></div><div className="text-right"><p className="text-2xl font-black text-indigo-600">{summary.total ? summary.percentage + "%" : "—"}</p><p className="text-[11px] font-semibold text-slate-400">Attendance</p></div></summary><div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">{summary.items.length ? <div className="space-y-2">{summary.items.slice(0, 12).map((item) => <div key={item.date} className="flex items-center justify-between text-sm"><span className="text-slate-500">{displayDate(item.date)}</span><span className={"rounded-full px-3 py-1 text-xs font-bold " + (item.status === "present" ? "bg-emerald-50 text-emerald-700" : item.status === "absent" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700")}>{statusLabel(item.status)}</span></div>)}</div> : <p className="text-sm text-slate-500">No attendance records yet.</p>}</div></details>; })}</div></section>
        </>}
        <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs font-medium text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
      </div>
    </main>
  );
}

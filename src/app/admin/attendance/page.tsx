"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Batch = { id: string; name: string; class_level: number; status: "active" | "archived" };
type Student = { id: string; name: string; enrolment_id: string; parent_name: string; parent_phone: string; batch_id: string };
type AttendanceStatus = "present" | "absent" | "late";
type QueuedMessage = { id: string; student_id: string; text: string; sent: boolean; created_at: string };
type HistoryItem = { date: string; status: AttendanceStatus };
type StudentHistory = { total: number; attended: number; percentage: number; items: HistoryItem[] };

const panel = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900";
const input = "mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const primary = "inline-flex min-h-12 items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200";
const localDateValue = (date = new Date()) => date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
const displayDate = (value: string) => value ? new Date(value + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
const whatsappNumber = (value: string) => { const digits = (value || "").replace(/\D/g, ""); return digits.length === 10 ? "91" + digits : digits.length === 12 && digits.startsWith("91") ? digits : ""; };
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
  const [messages, setMessages] = useState<QueuedMessage[]>([]);
  const [cancelMessages, setCancelMessages] = useState<QueuedMessage[]>([]);
  const [coachingName, setCoachingName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [queue, setQueue] = useState<QueuedMessage[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [queueWaiting, setQueueWaiting] = useState(false);
  const [queueTitle, setQueueTitle] = useState("Absence alerts");
  const [cancelNote, setCancelNote] = useState("");
  const [showCancel, setShowCancel] = useState(false);
  const waitingRef = useRef(false);
  const queueRef = useRef<QueuedMessage[]>([]);
  const indexRef = useRef(0);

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
  const loadRegister = useCallback(async () => {
    setStudents([]); setHistory({}); setMessages([]); setCancelMessages([]); setMarks({});
    if (!effectiveBatchIds.length) return;
    const [{ data: studentRows, error: studentError }, { data: queueRows, error: queueError }, { data: cancelRows, error: cancelError }] = await Promise.all([
      supabase.from("students").select("id,name,enrolment_id,parent_name,parent_phone,batch_id").in("batch_id", effectiveBatchIds).eq("is_active", true).order("name"),
      supabase.from("message_queue").select("id,student_id,text,sent,created_at").eq("owner_id", userId).eq("type", "attendance_absence:" + date).order("created_at"),
      supabase.from("message_queue").select("id,student_id,text,sent,created_at").eq("owner_id", userId).eq("type", "class_cancelled:" + date).order("created_at")
    ]);
    if (studentError) { setError(studentError.message); return; }
    if (queueError) setError(queueError.message);
    if (cancelError) setError(cancelError.message);
    const list = (studentRows || []) as Student[];
    setStudents(list);
    const ids = list.map((student) => student.id);
    setMessages(((queueRows || []) as QueuedMessage[]).filter((row) => ids.includes(row.student_id)));
    setCancelMessages(((cancelRows || []) as QueuedMessage[]).filter((row) => ids.includes(row.student_id)));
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
  }, [effectiveBatchIds.join(","), date, supabase, userId]);

  useEffect(() => { void loadRegister(); }, [loadRegister]);

  function markStudent(studentId: string, status: AttendanceStatus) { setMarks((current) => ({ ...current, [studentId]: status })); }
  function markAllPresent() { setMarks(Object.fromEntries(students.map((student) => [student.id, "present" as const]))); }

  async function refreshMessages(type: "attendance" | "cancel") {
    const queueType = (type === "attendance" ? "attendance_absence:" : "class_cancelled:") + date;
    const { data } = await supabase.from("message_queue").select("id,student_id,text,sent,created_at").eq("owner_id", userId).eq("type", queueType).order("created_at");
    const ids = new Set(students.map((student) => student.id));
    const filtered = ((data || []) as QueuedMessage[]).filter((message) => ids.has(message.student_id));
    if (type === "attendance") setMessages(filtered); else setCancelMessages(filtered);
    return filtered.filter((message) => !message.sent);
  }

  async function saveAttendance() {
    if (!effectiveBatchIds.length || !students.length) return;
    const marked = students.filter((student) => marks[student.id]);
    if (!marked.length) { setError("Mark at least one student before saving."); return; }
    setSaving(true); setError(""); setNotice("");
    const { error: dayError } = await supabase.from("class_days").upsert(effectiveBatchIds.map((id) => ({ owner_id: userId, batch_id: id, date, status: "held", note: null })), { onConflict: "batch_id,date" });
    if (dayError) { setSaving(false); setError(dayError.message); return; }
    const { error: attendanceError } = await supabase.from("attendance").upsert(marked.map((student) => ({ owner_id: userId, student_id: student.id, date, status: marks[student.id] })), { onConflict: "student_id,date" });
    if (attendanceError) { setSaving(false); setError(attendanceError.message); return; }
    const type = "attendance_absence:" + date;
    const ids = students.map((student) => student.id);
    const { error: clearError } = await supabase.from("message_queue").delete().eq("owner_id", userId).eq("type", type).eq("sent", false).in("student_id", ids);
    if (clearError) { setSaving(false); setError("Attendance saved, but unsent alerts could not be refreshed: " + clearError.message); return; }
    const absent = marked.filter((student) => marks[student.id] === "absent");
    const rows = absent.map((student) => {
      const batch = batches.find((item) => item.id === student.batch_id);
      return { owner_id: userId, student_id: student.id, type, sent: false, text: "Namaste " + (student.parent_name?.trim() || "Parent") + ", " + student.name + " was absent today (" + displayDate(date) + ") from " + (batch?.name || "the batch") + ". - " + coachingName };
    });
    if (rows.length) {
      const { error: queueError } = await supabase.from("message_queue").insert(rows);
      if (queueError) { setSaving(false); setError("Attendance saved, but alerts could not be queued: " + queueError.message); return; }
    }
    setSaving(false);
    setNotice("Attendance saved for " + marked.length + " students.");
    await refreshMessages("attendance");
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
      const type = "class_cancelled:" + date;
      const { error: clearError } = await supabase.from("message_queue").delete().eq("owner_id", userId).eq("type", type).eq("sent", false).in("student_id", ids);
      if (clearError) { setSaving(false); setError(clearError.message); return; }
      const rows = selectedStudents.map((student) => {
        const batch = batches.find((item) => item.id === student.batch_id);
        return { owner_id: userId, student_id: student.id, type, sent: false, text: "Namaste " + (student.parent_name?.trim() || "Parent") + ", today's class of " + (batch?.name || "the batch") + " is cancelled. - " + coachingName };
      });
      if (rows.length) {
        const { error: queueError } = await supabase.from("message_queue").insert(rows);
        if (queueError) { setSaving(false); setError(queueError.message); return; }
      }
    }
    setSaving(false); setShowCancel(false);
    setNotice("Class cancellation recorded. Attendance percentages exclude this day.");
    await loadRegister();
  }

  function openWhatsApp(message: QueuedMessage) {
    const student = students.find((item) => item.id === message.student_id);
    const phone = whatsappNumber(student?.parent_phone || "");
    if (!phone) { setError("Add a valid parent phone number for " + (student?.name || "this student") + " before opening WhatsApp."); return; }
    const opened = window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(message.text), "_blank");
    if (!opened) { setError("Your browser blocked the WhatsApp tab. Allow pop-ups and tap Send next again."); return; }
    opened.opener = null;
    setError(""); setQueueWaiting(true); waitingRef.current = true;
  }

  function startQueue(items: QueuedMessage[], title: string) {
    if (!items.length) return;
    queueRef.current = items; indexRef.current = 0; waitingRef.current = false;
    setQueue(items); setQueueIndex(0); setQueueTitle(title); setQueueWaiting(false);
    openWhatsApp(items[0]);
  }

  function skipQueueItem() {
    waitingRef.current = false; setQueueWaiting(false);
    const next = indexRef.current + 1; indexRef.current = next; setQueueIndex(next);
    if (next >= queueRef.current.length) { setQueue([]); setNotice("Guided queue completed. Skipped messages remain unsent."); }
  }

  useEffect(() => {
    async function onReturn() {
      if (document.visibilityState !== "visible" || !waitingRef.current || !queueRef.current[indexRef.current]) return;
      waitingRef.current = false; setQueueWaiting(false);
      const current = queueRef.current[indexRef.current];
      const { error: updateError } = await supabase.from("message_queue").update({ sent: true }).eq("id", current.id).eq("owner_id", userId);
      if (updateError) { setError("Could not update the message status: " + updateError.message); return; }
      setQueue((items) => items.map((item) => item.id === current.id ? { ...item, sent: true } : item));
      setMessages((items) => items.map((item) => item.id === current.id ? { ...item, sent: true } : item));
      setCancelMessages((items) => items.map((item) => item.id === current.id ? { ...item, sent: true } : item));
      const next = indexRef.current + 1; indexRef.current = next; setQueueIndex(next);
      if (next >= queueRef.current.length) { setQueue([]); setNotice("Guided queue completed."); }
    }
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => { window.removeEventListener("focus", onReturn); document.removeEventListener("visibilitychange", onReturn); };
  }, [supabase, userId]);

  const selectedBatches = batches.filter((batch) => effectiveBatchIds.includes(batch.id));
  const absentMessages = messages.filter((message) => !message.sent && students.some((student) => student.id === message.student_id));
  const unnotifiedCancelMessages = cancelMessages.filter((message) => !message.sent && students.some((student) => student.id === message.student_id));
  const markedCount = Object.keys(marks).filter((id) => students.some((student) => student.id === id)).length;
  const currentQueueItem = queue[queueIndex];
  const currentStudent = currentQueueItem && students.find((student) => student.id === currentQueueItem.student_id);
  const currentPhone = whatsappNumber(currentStudent?.parent_phone || "");

  return (
    <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7 sm:pt-9">
      <div className="mx-auto max-w-5xl">
        <header><a href="/admin" className="text-sm font-semibold text-indigo-600">← Teacher workspace</a><p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Daily records</p><h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Attendance</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Take attendance, combine batches and record cancelled classes.</p></header>
        {notice && <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</div>}
        {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>}
        <section className={panel + " mt-6"}>
          <div className="mb-4 flex flex-wrap gap-2"><button type="button" onClick={() => { setMode("single"); setSelectedBatchIds([]); setMarks({}); }} className={mode === "single" ? primary : secondary}>Single batch</button><button type="button" onClick={() => { setMode("combined"); setBatchId(""); setMarks({}); }} className={mode === "combined" ? primary : secondary}>Combined class</button></div>
          {mode === "single" ? <label className="block text-sm font-bold">Choose batch<select value={batchId} onChange={(event) => { setBatchId(event.target.value); setMarks({}); setError(""); }} className={input}><option value="">Select a batch</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>Class {batch.class_level} · {batch.name}</option>)}</select></label> : <div><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold">Select any batches to combine</p><button type="button" onClick={() => { setSelectedBatchIds(selectedBatchIds.length === batches.length ? [] : batches.map((batch) => batch.id)); setMarks({}); }} className={secondary}>{selectedBatchIds.length === batches.length ? "Clear all" : "Select all"}</button></div><div className="mt-3 grid gap-2 sm:grid-cols-2">{batches.map((batch) => <label key={batch.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-semibold dark:border-slate-700"><input type="checkbox" checked={selectedBatchIds.includes(batch.id)} onChange={(event) => { setSelectedBatchIds((ids) => event.target.checked ? [...ids, batch.id] : ids.filter((id) => id !== batch.id)); setMarks({}); }} /><span>Class {batch.class_level} · {batch.name}</span></label>)}</div></div>}
          <label className="mt-4 block text-sm font-bold">Attendance date<input type="date" value={date} max={localDateValue()} onChange={(event) => { setDate(event.target.value); setMarks({}); setError(""); }} className={input} /></label>
          {selectedBatches.length > 0 && <p className="mt-3 text-sm text-slate-500">{selectedBatches.length} batch(es) · {displayDate(date)}</p>}
        </section>
        {loading ? <div className="mt-6 animate-pulse rounded-2xl bg-white p-10 text-sm text-slate-400">Loading attendance…</div> : !effectiveBatchIds.length ? <div className={panel + " mt-6 text-center text-sm text-slate-500"}>Choose a batch to display its student register.</div> : students.length === 0 ? <div className={panel + " mt-6 text-center"}><h2 className="font-bold">No students in the selected batch(es)</h2><a href="/admin/batches" className={"mt-4 " + primary}>Manage students</a></div> : <>
          <section className="mt-6"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">Student register</h2><p className="mt-1 text-xs text-slate-500">{markedCount} of {students.length} marked · Unmarked students are not changed.</p></div><button type="button" onClick={markAllPresent} className={secondary}>✓ Mark all present</button></div>
            {selectedBatches.map((batch) => <div key={batch.id} className="mb-5"><h3 className="mb-2 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">Class {batch.class_level} · {batch.name}</h3><div className="space-y-3">{students.filter((student) => student.batch_id === batch.id).map((student) => <article key={student.id} className={panel + " p-4 sm:p-5"}><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h4 className="truncate font-extrabold">{student.name}</h4><p className="mt-1 text-xs text-slate-500">{student.enrolment_id} {student.parent_name ? "· " + student.parent_name : ""}</p></div><div className="grid grid-cols-3 gap-2 sm:w-[390px]">{(["present", "absent", "late"] as AttendanceStatus[]).map((status) => { const active = marks[student.id] === status; const style = status === "present" ? "border-emerald-500 bg-emerald-600 text-white" : status === "absent" ? "border-rose-500 bg-rose-600 text-white" : "border-amber-500 bg-amber-500 text-white"; return <button key={status} type="button" aria-pressed={active} onClick={() => markStudent(student.id, status)} className={"min-h-12 rounded-xl border px-2 text-xs font-extrabold " + (active ? style : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300")}>{statusLabel(status)}</button>; })}</div></div></article>)}</div></div>)}
            <div className="sticky bottom-3 z-10 mt-5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95"><p className="pl-2 text-xs font-semibold text-slate-500">{markedCount}/{students.length} marked</p><button type="button" onClick={() => void saveAttendance()} disabled={saving || !markedCount} className={primary}>{saving ? "Saving…" : "Save attendance"}</button></div>
          </section>
          <section className={panel + " mt-8"}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold">Class cancelled today</h2><p className="mt-1 text-xs text-slate-500">Applies to the currently selected batch or batches. Cancelled days are excluded from attendance totals.</p></div><button type="button" onClick={() => setShowCancel(!showCancel)} className={secondary}>{showCancel ? "Close" : "Cancel selected class(es)"}</button></div>{showCancel && <div className="mt-4"><label className="block text-sm font-semibold">Note (optional)<input value={cancelNote} onChange={(event) => setCancelNote(event.target.value)} placeholder="Reason for cancellation" className={input} /></label><button type="button" disabled={saving} onClick={() => void cancelSelectedClasses()} className={primary + " mt-3 w-full"}>{saving ? "Saving…" : "Confirm class cancellation"}</button></div>}</section>
          <section className="mt-8"><div className="mb-3"><h2 className="text-xl font-extrabold">Parent notifications</h2><p className="mt-1 text-sm text-slate-500">WhatsApp opens one parent chat at a time. Messages are not sent automatically.</p></div><div className="grid gap-3 sm:grid-cols-2"><div className={panel}><h3 className="font-bold">Absence alerts</h3><p className="mt-1 text-sm text-slate-500">{absentMessages.length} to notify</p>{absentMessages.length > 0 && <button type="button" onClick={() => startQueue(absentMessages, "Absence alerts")} className={primary + " mt-3 w-full"}>Send all absent alerts ({absentMessages.length})</button>}</div><div className={panel}><h3 className="font-bold">Class cancellation</h3><p className="mt-1 text-sm text-slate-500">{unnotifiedCancelMessages.length} to notify</p>{unnotifiedCancelMessages.length > 0 && <button type="button" onClick={() => startQueue(unnotifiedCancelMessages, "Class cancellation alerts")} className={primary + " mt-3 w-full"}>Notify parents ({unnotifiedCancelMessages.length})</button>}</div></div>
            {queue.length > 0 && currentQueueItem && <div className={panel + " mt-4 border-indigo-200 dark:border-indigo-800"}><div className="flex items-center justify-between gap-3"><h3 className="font-extrabold">{queueTitle}</h3><span className="text-sm font-bold text-indigo-700">{Math.min(queueIndex + 1, queue.length)} of {queue.length}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: (queueIndex / queue.length * 100) + "%" }} /></div><p className="mt-4 text-lg font-extrabold">{currentStudent?.name || "Student"}</p><p className="mt-1 text-xs leading-5 text-slate-500">{currentQueueItem.text}</p>{!currentPhone && <p className="mt-2 text-xs font-bold text-rose-600">Add a valid parent phone number before continuing.</p>}{queueWaiting ? <p className="mt-3 text-sm font-semibold text-emerald-700">Return to this tab after reviewing and sending the WhatsApp message. The queue will advance automatically.</p> : <div className="mt-4 grid grid-cols-2 gap-3"><button type="button" onClick={() => openWhatsApp(currentQueueItem)} disabled={!currentPhone} className={primary}>Send next</button><button type="button" onClick={skipQueueItem} className={secondary}>Skip</button></div>}</div>}
          </section>
          <section className="mt-10"><div className="mb-4"><h2 className="text-xl font-extrabold">Student attendance history</h2><p className="mt-1 text-sm text-slate-500">Present and Late count as attended. Cancelled days are excluded.</p></div><div className="space-y-3">{students.map((student) => { const summary = history[student.id] || { total: 0, attended: 0, percentage: 0, items: [] }; return <details key={student.id} className={panel}><summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3"><div><p className="font-extrabold">{student.name}</p><p className="mt-1 text-xs text-slate-500">{summary.attended} attended of {summary.total} recorded classes</p></div><div className="text-right"><p className="text-2xl font-black text-indigo-600">{summary.total ? summary.percentage + "%" : "—"}</p><p className="text-[11px] font-semibold text-slate-400">Attendance</p></div></summary><div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">{summary.items.length ? <div className="space-y-2">{summary.items.slice(0, 12).map((item) => <div key={item.date} className="flex items-center justify-between text-sm"><span className="text-slate-500">{displayDate(item.date)}</span><span className={"rounded-full px-3 py-1 text-xs font-bold " + (item.status === "present" ? "bg-emerald-50 text-emerald-700" : item.status === "absent" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700")}>{statusLabel(item.status)}</span></div>)}</div> : <p className="text-sm text-slate-500">No attendance records yet.</p>}</div></details>; })}</div></section>
        </>}
        <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs font-medium text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
      </div>
    </main>
  );
}

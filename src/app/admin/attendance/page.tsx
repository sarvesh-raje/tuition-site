"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Batch = { id: string; name: string; class_level: number; status: "active" | "archived" };
type Student = { id: string; name: string; enrolment_id: string; parent_name: string; parent_phone: string };
type AttendanceStatus = "present" | "absent" | "late";
type AttendanceRecord = { id: string; student_id: string; date: string; status: AttendanceStatus };
type QueuedMessage = { id: string; student_id: string; text: string; sent: boolean; created_at: string };
type HistoryItem = { date: string; status: AttendanceStatus };
type StudentHistory = { total: number; attended: number; percentage: number; items: HistoryItem[] };

const panel = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900";
const input = "mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const primary = "inline-flex min-h-12 items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200";

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}
function displayDate(value: string) {
  if (!value) return "";
  return new Date(value + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function whatsappNumber(value: string) {
  const digits = (value || "").replace(/\D/g, "");
  if (digits.length === 10) return "91" + digits;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return "";
}
function statusLabel(status: AttendanceStatus) {
  return status === "present" ? "Present" : status === "absent" ? "Absent" : "Late";
}

export default function AttendancePage() {
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState("");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [batchId, setBatchId] = useState("");
  const [date, setDate] = useState(localDateValue());
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [history, setHistory] = useState<Record<string, StudentHistory>>({});
  const [messages, setMessages] = useState<QueuedMessage[]>([]);
  const [coachingName, setCoachingName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadBatches = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) {
      window.location.assign("/login");
      return;
    }
    setUserId(auth.user.id);
    const [{ data: batchRows, error: batchError }, { data: settingsRows, error: settingsError }] = await Promise.all([
      supabase.from("batches").select("id,name,class_level,status").eq("status", "active").order("class_level").order("name"),
      supabase.from("settings").select("coaching_name").limit(1).maybeSingle()
    ]);
    if (batchError) setError(batchError.message);
    else setBatches((batchRows ?? []) as Batch[]);
    if (settingsError) setError(settingsError.message);
    setCoachingName(settingsRows?.coaching_name?.trim() || "your coaching class");
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadBatches(); }, [loadBatches]);

  useEffect(() => {
    let cancelled = false;
    async function loadBatchData() {
      setStudents([]);
      setHistory({});
      setMessages([]);
      setMarks({});
      setNotice("");
      if (!batchId) return;
      const [{ data: studentRows, error: studentError }, { data: attendanceRows, error: attendanceError }] = await Promise.all([
        supabase.from("students").select("id,name,enrolment_id,parent_name,parent_phone").eq("batch_id", batchId).order("name"),
        supabase.from("attendance").select("id,student_id,date,status").eq("date", date).order("created_at", { ascending: false })
      ]);
      if (cancelled) return;
      if (studentError) { setError(studentError.message); return; }
      if (attendanceError) { setError(attendanceError.message); return; }
      const studentList = (studentRows ?? []) as Student[];
      setStudents(studentList);
      const ids = studentList.map((student) => student.id);
      if (!ids.length) return;
      const { data: allHistory, error: historyError } = await supabase.from("attendance").select("student_id,date,status").in("student_id", ids).order("date", { ascending: false });
      if (cancelled) return;
      if (historyError) { setError(historyError.message); return; }
      const grouped: Record<string, StudentHistory> = {};
      for (const student of studentList) {
        const items = ((allHistory ?? []) as Array<{ student_id: string; date: string; status: AttendanceStatus }>)
          .filter((item) => item.student_id === student.id)
          .map((item) => ({ date: item.date, status: item.status }));
        const attended = items.filter((item) => item.status === "present" || item.status === "late").length;
        grouped[student.id] = { total: items.length, attended, percentage: items.length ? Math.round((attended / items.length) * 100) : 0, items };
      }
      setHistory(grouped);
      const { data: queueRows, error: queueError } = await supabase.from("message_queue")
        .select("id,student_id,text,sent,created_at")
        .eq("owner_id", userId)
        .like("type", "attendance_absence:%")
        .order("created_at", { ascending: false });
      if (!cancelled && queueError) setError(queueError.message);
      if (!cancelled && queueRows) {
        const studentSet = new Set(ids);
        setMessages((queueRows as QueuedMessage[]).filter((message) =>
          studentSet.has(message.student_id) && message.text.includes("(" + displayDate(date) + ")")
        ));
      }
    }
    void loadBatchData();
    return () => { cancelled = true; };
  }, [batchId, date, supabase, userId]);

  function markStudent(studentId: string, status: AttendanceStatus) {
    setMarks((current) => ({ ...current, [studentId]: status }));
  }
  function markAllPresent() {
    setMarks(Object.fromEntries(students.map((student) => [student.id, "present" as const])));
  }

  async function saveAttendance() {
    if (!batchId || !students.length) return;
    const marked = students.filter((student) => marks[student.id]);
    if (!marked.length) {
      setError("Mark at least one student before saving.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    const attendanceRows = marked.map((student) => ({
      owner_id: userId,
      student_id: student.id,
      date,
      status: marks[student.id]
    }));
    const { error: attendanceError } = await supabase.from("attendance")
      .upsert(attendanceRows, { onConflict: "student_id,date" });
    if (attendanceError) {
      setSaving(false);
      setError(attendanceError.message);
      return;
    }

    const type = "attendance_absence:" + date;
    const studentIds = students.map((student) => student.id);
    const { error: clearError } = await supabase.from("message_queue")
      .delete()
      .eq("owner_id", userId)
      .eq("type", type)
      .eq("sent", false)
      .in("student_id", studentIds);
    if (clearError) {
      setSaving(false);
      setError("Attendance was saved, but pending reminders could not be refreshed: " + clearError.message);
      return;
    }

    const absentStudents = marked.filter((student) => marks[student.id] === "absent");
    const queueRows = absentStudents.map((student) => ({
      owner_id: userId,
      student_id: student.id,
      type,
      text: "Namaste " + (student.parent_name?.trim() || "Parent") + ", " + student.name + " was absent today (" + displayDate(date) + ") from " + (batches.find((batch) => batch.id === batchId)?.name || "the batch") + ". - " + coachingName,
      sent: false
    }));
    if (queueRows.length) {
      const { error: queueError } = await supabase.from("message_queue").insert(queueRows);
      if (queueError) {
        setSaving(false);
        setError("Attendance was saved, but WhatsApp reminders could not be queued: " + queueError.message);
        return;
      }
    }
    setSaving(false);
    setNotice("Attendance saved for " + marked.length + " " + (marked.length === 1 ? "student" : "students") + ". " + absentStudents.length + " absence reminder" + (absentStudents.length === 1 ? " is" : "s are") + " ready for you to send.");
    const { data: refreshed } = await supabase.from("message_queue")
      .select("id,student_id,text,sent,created_at")
      .eq("owner_id", userId).eq("type", type).order("created_at", { ascending: false });
    setMessages((refreshed ?? []) as QueuedMessage[]);
    const { data: historyRows } = await supabase.from("attendance")
      .select("student_id,date,status").in("student_id", studentIds).order("date", { ascending: false });
    if (historyRows) {
      const grouped: Record<string, StudentHistory> = {};
      for (const student of students) {
        const items = (historyRows as Array<{ student_id: string; date: string; status: AttendanceStatus }>)
          .filter((item) => item.student_id === student.id).map((item) => ({ date: item.date, status: item.status }));
        const attended = items.filter((item) => item.status === "present" || item.status === "late").length;
        grouped[student.id] = { total: items.length, attended, percentage: items.length ? Math.round((attended / items.length) * 100) : 0, items };
      }
      setHistory(grouped);
    }
  }

  async function markMessageSent(message: QueuedMessage) {
    if (message.sent) return;
    const { error: updateError } = await supabase.from("message_queue")
      .update({ sent: true }).eq("id", message.id).eq("owner_id", userId);
    if (updateError) {
      setError("WhatsApp opened, but the sent status could not be saved: " + updateError.message);
      return;
    }
    setMessages((current) => current.map((item) => item.id === message.id ? { ...item, sent: true } : item));
  }

  const selectedBatch = batches.find((batch) => batch.id === batchId);
  const absentMessages = messages.filter((message) => !message.sent && students.some((student) => student.id === message.student_id));
  const markedCount = Object.keys(marks).filter((id) => students.some((student) => student.id === id)).length;

  return (
    <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7 sm:pt-9">
      <div className="mx-auto max-w-5xl">
        <header>
          <a href="/admin" className="text-sm font-semibold text-indigo-600 hover:text-indigo-800">← Teacher workspace</a>
          <p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Daily records</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Attendance</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Take the register, keep a clear history and prepare absence reminders.</p>
        </header>

        {notice && <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">{notice}</div>}
        {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>}

        <section className={panel + " mt-6"}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Choose batch
              <select value={batchId} onChange={(event) => { setBatchId(event.target.value); setMarks({}); setError(""); }} className={input}>
                <option value="">Select a batch</option>
                {batches.map((batch) => <option key={batch.id} value={batch.id}>Class {batch.class_level} · {batch.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Attendance date
              <input type="date" value={date} max={localDateValue()} onChange={(event) => { setDate(event.target.value); setMarks({}); setError(""); }} className={input} />
            </label>
          </div>
          {selectedBatch && <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Class {selectedBatch.class_level} · {selectedBatch.name} <span className="mx-1">·</span> {displayDate(date)}</p>}
        </section>

        {loading ? <div className="mt-6 animate-pulse rounded-2xl bg-white p-10 text-sm text-slate-400 dark:bg-slate-900">Loading attendance…</div> : !batchId ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-xl text-indigo-600 dark:bg-indigo-950">✓</div>
            <h2 className="mt-4 text-lg font-bold">Choose a batch to begin</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">Your student register will appear here. No attendance is marked until you choose each status.</p>
          </div>
        ) : students.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold">No students in this batch</h2>
            <p className="mt-2 text-sm text-slate-500">Add students from Batches & students before taking attendance.</p>
            <a href="/admin/batches" className={"mt-5 " + primary}>Manage students</a>
          </div>
        ) : (
          <>
            <section className="mt-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-xl font-extrabold">Student register</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{markedCount} of {students.length} marked · Unmarked students are not changed when you save.</p></div>
                <button type="button" onClick={markAllPresent} className={secondary}>✓ Mark all present</button>
              </div>
              <div className="space-y-3">
                {students.map((student) => (
                  <article key={student.id} className={panel + " p-4 sm:p-5"}>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-extrabold">{student.name}</h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{student.enrolment_id} {student.parent_name ? "· " + student.parent_name : ""}</p>
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:w-[390px]">
                        {(["present", "absent", "late"] as AttendanceStatus[]).map((status) => {
                          const active = marks[student.id] === status;
                          const style = status === "present" ? "border-emerald-500 bg-emerald-600 text-white" : status === "absent" ? "border-rose-500 bg-rose-600 text-white" : "border-amber-500 bg-amber-500 text-white";
                          return <button key={status} type="button" aria-pressed={active} onClick={() => markStudent(student.id, status)} className={"min-h-12 rounded-xl border px-2 text-xs font-extrabold transition sm:text-sm " + (active ? style : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300")}>{statusLabel(status)}</button>;
                        })}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <div className="sticky bottom-3 z-10 mt-5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
                <p className="pl-2 text-xs font-semibold text-slate-500">{markedCount}/{students.length} marked</p>
                <button type="button" onClick={() => void saveAttendance()} disabled={saving || !markedCount} className={primary}>{saving ? "Saving…" : "Save attendance"}</button>
              </div>
            </section>

            <section className="mt-10">
              <div className="mb-4"><h2 className="text-xl font-extrabold">Absence reminders</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Messages open in WhatsApp only when you tap Send. Nothing is sent in the background.</p></div>
              {absentMessages.length === 0 ? <div className={panel + " border-dashed text-sm text-slate-500"}>No pending absence reminders for this batch and date.</div> : <div className="space-y-3">{absentMessages.map((message) => {
                const student = students.find((item) => item.id === message.student_id);
                const phone = whatsappNumber(student?.parent_phone || "");
                const href = phone ? "https://wa.me/" + phone + "?text=" + encodeURIComponent(message.text) : "";
                return <article key={message.id} className={panel + " flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"}>
                  <div><p className="font-bold">{student?.name || "Student"}</p><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{message.text}</p>{!phone && <p className="mt-1 text-xs font-semibold text-rose-600">Add a valid 10-digit Indian parent phone number in the student record.</p>}</div>
                  {phone ? <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => void markMessageSent(message)} className={primary}>Send on WhatsApp ↗</a> : <a href="/admin/batches" className={secondary}>Update parent phone</a>}
                </article>;
              })}</div>}
            </section>

            <section className="mt-10">
              <div className="mb-4"><h2 className="text-xl font-extrabold">Student attendance history</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Attendance percentage counts Present and Late as attended.</p></div>
              <div className="space-y-3">
                {students.map((student) => {
                  const summary = history[student.id] || { total: 0, attended: 0, percentage: 0, items: [] };
                  return <details key={student.id} className={panel}>
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                      <div><p className="font-extrabold">{student.name}</p><p className="mt-1 text-xs text-slate-500">{summary.attended} attended of {summary.total} recorded classes</p></div>
                      <div className="text-right"><p className="text-2xl font-black text-indigo-600">{summary.total ? summary.percentage + "%" : "—"}</p><p className="text-[11px] font-semibold text-slate-400">Attendance</p></div>
                    </summary>
                    <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                      {summary.items.length ? <div className="space-y-2">{summary.items.slice(0, 12).map((item) => <div key={item.date} className="flex items-center justify-between text-sm"><span className="text-slate-500">{displayDate(item.date)}</span><span className={"rounded-full px-3 py-1 text-xs font-bold " + (item.status === "present" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : item.status === "absent" ? "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300")}>{statusLabel(item.status)}</span></div>)}</div> : <p className="text-sm text-slate-500">No attendance records yet.</p>}
                    </div>
                  </details>;
                })}
              </div>
            </section>
          </>
        )}

        <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs font-medium text-slate-400 dark:border-slate-800">Designed &amp; created by Sarvesh Raje</footer>
      </div>
    </main>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Batch = {
  id: string;
  owner_id: string;
  class_level: number;
  name: string;
  days: string[];
  start_time: string;
  end_time: string;
  status: "active" | "archived";
  whatsapp_group_url: string | null;
};
type Student = {
  id: string;
  owner_id: string;
  enrolment_id: string;
  name: string;
  student_phone: string;
  parent_name: string;
  parent_phone: string;
  batch_id: string | null;
};
type BatchDraft = {
  class_level: string;
  name: string;
  customName: string;
  days: string[];
  start_time: string;
  end_time: string;
  whatsapp_group_url: string;
};
type StudentDraft = {
  name: string;
  student_phone: string;
  parent_name: string;
  parent_phone: string;
  class_level: string;
  batch_id: string;
};

const dayOptions = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const batchNames = ["Morning", "Afternoon", "Evening"];
const classCardTones: Record<number, string> = { 6: "border-[#d5e4f7] bg-[#f1f6ff] dark:border-[#29466c] dark:bg-[#16263d]", 7: "border-[#d4e9df] bg-[#eff8f4] dark:border-[#285347] dark:bg-[#142d29]", 8: "border-[#f0dfc6] bg-[#fff8ee] dark:border-[#634a2b] dark:bg-[#31271b]", 9: "border-[#e2d8f2] bg-[#f7f3fc] dark:border-[#4a3b65] dark:bg-[#28213b]", 10: "border-[#dbe3eb] bg-[#f3f6f8] dark:border-[#3b5063] dark:bg-[#1d2b38]" };
const blankBatch = (): BatchDraft => ({
  class_level: "",
  name: "",
  customName: "",
  days: [],
  start_time: "",
  end_time: "",
  whatsapp_group_url: "",
});
const blankStudent = (batch?: Batch): StudentDraft => ({
  name: "",
  student_phone: "",
  parent_name: "",
  parent_phone: "",
  class_level: String(batch?.class_level ?? "6"),
  batch_id: batch?.id ?? "",
});
const normalizePhone = (value: string) => { const digits = value.replace(/\D/g, ""); return digits.length === 10 ? "91" + digits : digits; };
const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white";
const labelClass = "block text-sm font-semibold text-slate-700 dark:text-slate-200";
const primaryButton = "inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200";
const panelClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950";

function timeLabel(value: string) {
  return value?.slice(0, 5) || "";
}

export default function BatchesPage() {
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState("");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"active" | "archived">("active");
  const [search, setSearch] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [batchModal, setBatchModal] = useState(false);
  const [batchDraft, setBatchDraft] = useState<BatchDraft>(blankBatch());
  const [editingBatchId, setEditingBatchId] = useState("");
  const [deleteBatch, setDeleteBatch] = useState<Batch | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [studentModal, setStudentModal] = useState(false);
  const [studentDraft, setStudentDraft] = useState<StudentDraft>(blankStudent());
  const [editingStudentId, setEditingStudentId] = useState("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickNames, setQuickNames] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      window.location.assign("/login");
      return;
    }
    setUserId(auth.user.id);
    const [batchResult, studentResult] = await Promise.all([
      supabase.from("batches").select("id,owner_id,class_level,name,days,start_time,end_time,status,whatsapp_group_url").order("class_level").order("start_time"),
      supabase.from("students").select("id,owner_id,enrolment_id,name,student_phone,parent_name,parent_phone,batch_id").order("name")
    ]);
    if (batchResult.error) setError(batchResult.error.message);
    else setBatches((batchResult.data ?? []) as Batch[]);
    if (studentResult.error) setError(studentResult.error.message);
    else setStudents((studentResult.data ?? []) as Student[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void load(); }, [load]);

  const visibleBatches = batches.filter((batch) => batch.status === tab);
  const filteredBatches = visibleBatches.filter((batch) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return batch.name.toLowerCase().includes(term)
      || String(batch.class_level).includes(term)
      || students.some((student) => student.batch_id === batch.id && (student.name.toLowerCase().includes(term) || student.enrolment_id.toLowerCase().includes(term)));
  });
  const selectedBatch = batches.find((batch) => batch.id === selectedBatchId) ?? null;
  const selectedStudents = students.filter((student) => student.batch_id === selectedBatchId).filter((student) => {
    const term = search.trim().toLowerCase();
    return !term || [student.name, student.enrolment_id, student.parent_name, student.parent_phone].some((value) => (value || "").toLowerCase().includes(term));
  });
  const batchesForStudentClass = batches.filter((batch) => batch.class_level === Number(studentDraft.class_level) && (batch.status === "active" || batch.id === studentDraft.batch_id));

  function openCreateBatch() {
    setEditingBatchId("");
    setBatchDraft(blankBatch());
    setError("");
    setBatchModal(true);
  }
  function openEditBatch(batch: Batch) {
    setEditingBatchId(batch.id);
    setBatchDraft({
      class_level: String(batch.class_level),
      name: batchNames.includes(batch.name) ? batch.name : "Custom",
      customName: batchNames.includes(batch.name) ? "" : batch.name,
      days: batch.days ?? [],
      start_time: timeLabel(batch.start_time),
      end_time: timeLabel(batch.end_time),
      whatsapp_group_url: batch.whatsapp_group_url ?? "",
    });
    setError("");
    setBatchModal(true);
  }
  useEffect(() => {
    if (loading || batchModal) return;
    const editId = new URLSearchParams(window.location.search).get("edit");
    if (!editId) return;
    const batch = batches.find((item) => item.id === editId);
    if (batch) {
      openEditBatch(batch);
      window.history.replaceState({}, "", "/admin/batches");
    }
  }, [loading, batchModal, batches, openEditBatch]);

  async function saveBatch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = batchDraft.name === "Custom" ? batchDraft.customName.trim() : batchDraft.name;
    if (!batchDraft.class_level) { setError("Choose a class first."); return; }
    if (!name) { setError("Enter a batch name."); return; }
    if (!batchDraft.days.length) { setError("Choose at least one class day."); return; }
    if (batchDraft.end_time <= batchDraft.start_time) { setError("End time must be later than start time."); return; }
    setSaving(true); setError(""); setNotice("");
    const values = {
      class_level: Number(batchDraft.class_level),
      name,
      days: batchDraft.days,
      start_time: batchDraft.start_time,
      end_time: batchDraft.end_time,
      whatsapp_group_url: batchDraft.whatsapp_group_url.trim() || null,
    };
    if (values.whatsapp_group_url && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+(?:[/?#].*)?$/.test(values.whatsapp_group_url)) {
      setError("Use a valid WhatsApp group link beginning with https://chat.whatsapp.com/.");
      return;
    }
    const result = editingBatchId
      ? await supabase.from("batches").update(values).eq("id", editingBatchId).eq("owner_id", userId)
      : await supabase.from("batches").insert({ ...values, owner_id: userId });
    setSaving(false);
    if (result.error) { setError(result.error.message); return; }
    setBatchModal(false);
    setNotice(editingBatchId ? "Batch details updated." : "Batch created.");
    await load();
  }
  async function archiveBatch(batch: Batch) {
    if (!window.confirm("Close this batch? It will move to Archived and all student, attendance and payment records will be kept.")) return;
    const { error: updateError } = await supabase.from("batches").update({ status: "archived" }).eq("id", batch.id).eq("owner_id", userId);
    if (updateError) setError(updateError.message);
    else { setNotice("Batch moved to Archived. Its records are preserved."); if (selectedBatchId === batch.id) setSelectedBatchId(""); await load(); }
  }
  async function restoreBatch(batch: Batch) {
    const { error: updateError } = await supabase.from("batches").update({ status: "active" }).eq("id", batch.id).eq("owner_id", userId);
    if (updateError) setError(updateError.message);
    else { setNotice("Batch restored to Active."); await load(); }
  }
  async function permanentlyDeleteBatch() {
    if (!deleteBatch || deleteConfirmation !== deleteBatch.name) return;
    const count = students.filter((student) => student.batch_id === deleteBatch.id).length;
    if (count) { setError("Move or remove the students in this batch before permanently deleting it."); return; }
    setSaving(true);
    const { error: deleteError } = await supabase.from("batches").delete().eq("id", deleteBatch.id).eq("owner_id", userId);
    setSaving(false);
    if (deleteError) { setError(deleteError.message); return; }
    setDeleteBatch(null); setDeleteConfirmation(""); setNotice("Batch permanently deleted."); await load();
  }
  function openAddStudent(batch: Batch) {
    setEditingStudentId("");
    setStudentDraft(blankStudent(batch));
    setError("");
    setStudentModal(true);
  }
  function openEditStudent(student: Student) {
    const batch = batches.find((item) => item.id === student.batch_id);
    setEditingStudentId(student.id);
    setStudentDraft({
      name: student.name,
      student_phone: student.student_phone ?? "",
      parent_name: student.parent_name ?? "",
      parent_phone: student.parent_phone ?? "",
      class_level: String(batch?.class_level ?? "6"),
      batch_id: student.batch_id ?? ""
    });
    setError("");
    setStudentModal(true);
  }
  useEffect(() => {
    if (loading || studentModal) return;
    const studentId = new URLSearchParams(window.location.search).get("student");
    if (!studentId) return;
    const student = students.find((item) => item.id === studentId);
    if (student) {
      openEditStudent(student);
      window.history.replaceState({}, "", "/admin/batches");
    }
  }, [loading, studentModal, students]);

  async function saveStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!studentDraft.batch_id) { setError("Choose a batch for this student."); return; }
    setSaving(true); setError(""); setNotice("");
    const values = {
      name: studentDraft.name.trim(),
      student_phone: normalizePhone(studentDraft.student_phone),
      parent_name: studentDraft.parent_name.trim(),
      parent_phone: normalizePhone(studentDraft.parent_phone),
      batch_id: studentDraft.batch_id
    };
    const result = editingStudentId
      ? await supabase.from("students").update(values).eq("id", editingStudentId).eq("owner_id", userId)
      : await supabase.from("students").insert({ ...values, owner_id: userId });
    setSaving(false);
    if (result.error) { setError(result.error.message); return; }
    setStudentModal(false);
    setNotice(editingStudentId ? "Student details updated." : "Student added. Enrolment ID generated automatically.");
    await load();
  }
  async function removeStudent(student: Student) {
    const confirmed = window.confirm("Permanently remove " + student.name + "? Their attendance and payment history linked to this student will also be deleted. This cannot be undone.");
    if (!confirmed) return;
    const { error: deleteError } = await supabase.from("students").delete().eq("id", student.id).eq("owner_id", userId);
    if (deleteError) setError(deleteError.message);
    else { setNotice(student.name + " was removed."); await load(); }
  }
  async function quickAddStudents(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedBatch || !quickNames.trim()) return;
    const names = Array.from(new Set(quickNames.split(/\r?\n|,/).map((name) => name.trim()).filter(Boolean)));
    if (!names.length) return;
    setSaving(true); setError(""); setNotice("");
    const rows = names.map((name) => ({
      owner_id: userId,
      batch_id: selectedBatch.id,
      name,
      student_phone: "",
      parent_name: "",
      parent_phone: ""
    }));
    const { error: insertError } = await supabase.from("students").insert(rows);
    setSaving(false);
    if (insertError) { setError(insertError.message); return; }
    setQuickNames(""); setQuickAddOpen(false);
    setNotice(names.length + " students added. You can fill in parent details by editing each record.");
    await load();
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7 sm:pt-9">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <a href="/admin" className="text-sm font-semibold text-indigo-600 hover:text-indigo-800">← Teacher workspace</a>
            <p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Class management</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Batches & students</h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Set class timings, manage enrolments and keep every record together.</p>
          </div>
          <button onClick={openCreateBatch} className={primaryButton}>＋ Create batch</button>
        </header>

        {notice && <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">{notice}</div>}
        {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>}

        <section className="mt-7 grid grid-cols-2 gap-3 sm:max-w-md">
          <div className={panelClass}><p className="text-sm font-medium text-slate-500 dark:text-slate-400">Active batches</p><p className="mt-2 text-3xl font-black">{batches.filter((b) => b.status === "active").length}</p></div>
          <div className={panelClass}><p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total students</p><p className="mt-2 text-3xl font-black">{students.length}</p></div>
        </section>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex w-fit rounded-xl bg-slate-200/70 p-1 dark:bg-slate-900">
            <button onClick={() => { setTab("active"); setSelectedBatchId(""); }} className={"rounded-lg px-4 py-2.5 text-sm font-bold " + (tab === "active" ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-800 dark:text-indigo-300" : "text-slate-500")}>Active ({batches.filter((b) => b.status === "active").length})</button>
            <button onClick={() => { setTab("archived"); setSelectedBatchId(""); }} className={"rounded-lg px-4 py-2.5 text-sm font-bold " + (tab === "archived" ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-800 dark:text-indigo-300" : "text-slate-500")}>Archived ({batches.filter((b) => b.status === "archived").length})</button>
          </div>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search batches or students…" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-800 dark:bg-slate-900 sm:max-w-xs" />
        </div>

        {loading ? <div className="mt-8 animate-pulse rounded-2xl bg-white p-10 text-sm text-slate-400 dark:bg-slate-900">Loading your batches…</div> : filteredBatches.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-xl text-indigo-600 dark:bg-indigo-950">▦</div>
            <h2 className="mt-4 text-lg font-bold">{tab === "active" ? "No batches yet" : "No archived batches"}</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">{tab === "active" ? "Create your first batch to start adding students. Your class list will appear here." : "When you close a batch, it will be kept here with its records."}</p>
            {tab === "active" && <button onClick={openCreateBatch} className={"mt-5 " + primaryButton}>Create your first batch</button>}
          </div>
        ) : (
          <div className="mt-6 space-y-8">
            {[6, 7, 8, 9, 10].map((level) => {
              const classBatches = filteredBatches.filter((batch) => batch.class_level === level);
              if (!classBatches.length) return null;
              return <section key={level}>
                <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-extrabold">Class {level}</h2><span className="text-xs font-semibold text-slate-400">{classBatches.length} {classBatches.length === 1 ? "batch" : "batches"}</span></div>
                <div className="grid gap-3 lg:grid-cols-2">
                  {classBatches.map((batch) => {
                    const count = students.filter((student) => student.batch_id === batch.id).length;
                    const open = selectedBatchId === batch.id;
                    return <article key={batch.id} className={"overflow-hidden rounded-2xl border shadow-sm transition " + (classCardTones[batch.class_level] || classCardTones[6]) + (open ? " ring-2 ring-indigo-500/10" : "")}>
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div><div className="flex items-center gap-2"><span className="inline-flex rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-slate-700 dark:bg-slate-950/60 dark:text-slate-200">Class {batch.class_level}</span><span className="text-sm font-extrabold">{batch.name}</span></div><h3 className="mt-3 text-xl font-extrabold">{timeLabel(batch.start_time)} – {timeLabel(batch.end_time)}</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{(batch.days ?? []).join(" · ") || "Days not set"}</p></div>
                          
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2">{batch.whatsapp_group_url && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">Group linked</span>}</div>
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                          <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">{count} {count === 1 ? "student" : "students"}</span>
                          <div className="flex flex-wrap gap-2">
                            <button onClick={() => setSelectedBatchId(open ? "" : batch.id)} className={secondaryButton}>{open ? "Hide students" : "Students"}</button>
                            <button onClick={() => openEditBatch(batch)} className={secondaryButton}>Edit</button>
                            {batch.status === "active" ? <button onClick={() => void archiveBatch(batch)} className="min-h-11 rounded-xl px-3 py-2 text-sm font-semibold text-amber-700 transition hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40">Close batch</button> : <button onClick={() => void restoreBatch(batch)} className="min-h-11 rounded-xl px-3 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40">Restore</button>}
                          </div>
                        </div>
                        {tab === "archived" && <button onClick={() => { setDeleteBatch(batch); setDeleteConfirmation(""); }} className="mt-3 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400">Delete batch permanently</button>}
                      </div>
                      {open && <div className="border-t border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3"><div><h4 className="font-extrabold">Students in {batch.name}</h4><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Enrolment IDs are generated when a student is saved.</p></div>{batch.status === "active" && <div className="flex flex-wrap gap-2"><button onClick={() => { setQuickAddOpen(!quickAddOpen); setQuickNames(""); }} className={secondaryButton}>Quick add names</button><button onClick={() => openAddStudent(batch)} className={primaryButton}>＋ Add student</button></div>}</div>
                        {quickAddOpen && <form onSubmit={quickAddStudents} className="mt-4 rounded-xl border border-indigo-100 bg-white p-4 dark:border-indigo-900 dark:bg-slate-900"><label className={labelClass}>Paste student names <span className="font-normal text-slate-400">(one per line or separated by commas)</span><textarea required rows={4} value={quickNames} onChange={(event) => setQuickNames(event.target.value)} placeholder={"Aarav Sharma\nAnaya Patil\nIshaan Joshi"} className={inputClass + " resize-y"} /></label><p className="mt-2 text-xs text-slate-500">Parent and phone details can be completed later using Edit.</p><div className="mt-3 flex gap-2"><button disabled={saving} className={primaryButton}>{saving ? "Adding…" : "Add names to this batch"}</button><button type="button" onClick={() => setQuickAddOpen(false)} className={secondaryButton}>Cancel</button></div></form>}
                        {selectedStudents.length === 0 ? <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-7 text-center dark:border-slate-800 dark:bg-slate-900"><p className="text-sm font-semibold">No students in this batch yet.</p><p className="mt-1 text-xs text-slate-500">Add one student or paste a list of names.</p></div> : <div className="mt-4 space-y-2">{selectedStudents.map((student) => <div key={student.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-bold">{student.name}</p><span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{student.enrolment_id}</span></div><p className="mt-1 truncate text-xs text-slate-500">{student.parent_name || "Parent details not added"}{student.parent_phone ? " · " + student.parent_phone : ""}</p></div><div className="flex flex-wrap items-center gap-2"><button onClick={() => openEditStudent(student)} className={secondaryButton}>Edit / Move</button><button onClick={() => void removeStudent(student)} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30">Remove</button></div></div>)}</div>}
                      </div>}
                    </article>;
                  })}
                </div>
              </section>;
            })}
          </div>
        )}

        {batchModal && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setBatchModal(false); }}><form onSubmit={saveBatch} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-950 sm:rounded-3xl sm:p-7"><div className="flex items-start justify-between"><div><p className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">Batch details</p><h2 className="mt-1 text-2xl font-black">{editingBatchId ? "Edit batch" : "Create batch"}</h2></div><button type="button" onClick={() => setBatchModal(false)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-lg dark:bg-slate-800">×</button></div>
          <div className="mt-6"><span className={labelClass}>1. Choose class</span><div className="mt-2 grid grid-cols-5 gap-2">{[6, 7, 8, 9, 10].map((level) => <button type="button" key={level} onClick={() => setBatchDraft({ ...batchDraft, class_level: String(level) })} aria-pressed={batchDraft.class_level === String(level)} className={"min-h-16 rounded-2xl border text-center transition active:scale-95 " + (batchDraft.class_level === String(level) ? "border-indigo-600 bg-indigo-600 text-white shadow-md" : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200")}><span className="block text-2xl font-black">{level}</span><span className="text-[10px] font-bold uppercase tracking-wide">Class</span></button>)}</div><div className="mt-5"><span className={labelClass}>2. Batch name</span><div className="mt-2 flex flex-wrap gap-2">{[...batchNames, "Custom"].map((name) => <button type="button" key={name} onClick={() => setBatchDraft({ ...batchDraft, name })} className={"rounded-full border px-3.5 py-2 text-sm font-semibold transition " + (batchDraft.name === name ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300")}>{name}</button>)}</div>{batchDraft.name === "Custom" && <input required value={batchDraft.customName} onChange={(event) => setBatchDraft({ ...batchDraft, customName: event.target.value })} placeholder="Enter custom batch name" className={inputClass} />}</div></div>
          <div className="mt-5"><span className={labelClass}>Class days</span><div className="mt-2 flex flex-wrap gap-2">{dayOptions.map((day) => <button type="button" key={day} onClick={() => setBatchDraft({ ...batchDraft, days: batchDraft.days.includes(day) ? batchDraft.days.filter((item) => item !== day) : [...batchDraft.days, day] })} className={"rounded-full border px-3 py-2 text-xs font-bold transition " + (batchDraft.days.includes(day) ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300")}>{day.slice(0, 3)}</button>)}</div></div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2"><label className={labelClass}>Start time<input required type="time" value={batchDraft.start_time} onChange={(event) => setBatchDraft({ ...batchDraft, start_time: event.target.value })} className={inputClass} /></label><label className={labelClass}>End time<input required type="time" value={batchDraft.end_time} onChange={(event) => setBatchDraft({ ...batchDraft, end_time: event.target.value })} className={inputClass} /></label></div>
          <label className={labelClass + " mt-5 block"}>WhatsApp group link <span className="font-normal text-slate-400">(optional; can be added later)</span><input type="url" value={batchDraft.whatsapp_group_url} onChange={(event) => setBatchDraft({ ...batchDraft, whatsapp_group_url: event.target.value })} placeholder="https://chat.whatsapp.com/…" className={inputClass} /></label>
          {error && <p role="alert" className="mt-4 text-sm font-medium text-rose-600">{error}</p>}<div className="mt-7 flex gap-3"><button disabled={saving} className={"flex-1 " + primaryButton}>{saving ? "Saving…" : editingBatchId ? "Save changes" : "Create batch"}</button><button type="button" onClick={() => setBatchModal(false)} className={secondaryButton}>Cancel</button></div>
        </form></div>}

        {studentModal && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setStudentModal(false); }}><form onSubmit={saveStudent} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-950 sm:rounded-3xl sm:p-7"><div className="flex items-start justify-between"><div><p className="text-xs font-extrabold uppercase tracking-widest text-indigo-600">Student record</p><h2 className="mt-1 text-2xl font-black">{editingStudentId ? "Edit student" : "Add student"}</h2></div><button type="button" onClick={() => setStudentModal(false)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-lg dark:bg-slate-800">×</button></div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2"><label className={labelClass}>Student name<input required autoFocus value={studentDraft.name} onChange={(event) => setStudentDraft({ ...studentDraft, name: event.target.value })} placeholder="Full name" className={inputClass} /></label><label className={labelClass}>Student phone <span className="font-normal text-slate-400">(optional)</span><input type="tel" value={studentDraft.student_phone} onChange={(event) => setStudentDraft({ ...studentDraft, student_phone: event.target.value })} placeholder="Phone number" className={inputClass} /></label><label className={labelClass}>Parent name <span className="font-normal text-slate-400">(optional)</span><input value={studentDraft.parent_name} onChange={(event) => setStudentDraft({ ...studentDraft, parent_name: event.target.value })} placeholder="Parent / guardian name" className={inputClass} /></label><label className={labelClass}>Parent phone <span className="font-normal text-slate-400">(optional)</span><input type="tel" value={studentDraft.parent_phone} onChange={(event) => setStudentDraft({ ...studentDraft, parent_phone: event.target.value })} placeholder="Parent phone number" className={inputClass} /></label><label className={labelClass}>Class<select value={studentDraft.class_level} onChange={(event) => { const level = event.target.value; const first = batches.find((batch) => batch.class_level === Number(level) && batch.status === "active"); setStudentDraft({ ...studentDraft, class_level: level, batch_id: first?.id ?? "" }); }} className={inputClass}>{[6, 7, 8, 9, 10].map((level) => <option key={level} value={level}>Class {level}</option>)}</select></label><label className={labelClass}>Batch<select required value={studentDraft.batch_id} onChange={(event) => setStudentDraft({ ...studentDraft, batch_id: event.target.value })} className={inputClass}><option value="">Select batch</option>{batchesForStudentClass.map((batch) => <option key={batch.id} value={batch.id}>{batch.name} · {timeLabel(batch.start_time)}</option>)}</select></label></div>
          {!batchesForStudentClass.length && <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">There is no active batch for this class. Create one first or choose another class.</p>}
          <p className="mt-4 rounded-xl bg-indigo-50 px-4 py-3 text-xs leading-5 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">A short enrolment ID (SC-####) will be generated automatically when this student is saved.</p>
          {error && <p role="alert" className="mt-4 text-sm font-medium text-rose-600">{error}</p>}<div className="mt-7 flex gap-3"><button disabled={saving || !batchesForStudentClass.length} className={"flex-1 " + primaryButton}>{saving ? "Saving…" : editingStudentId ? "Save student" : "Add student"}</button><button type="button" onClick={() => setStudentModal(false)} className={secondaryButton}>Cancel</button></div>
        </form></div>}

        {deleteBatch && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"><div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl dark:bg-slate-950"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-rose-50 text-xl text-rose-600 dark:bg-rose-950/50">!</div><h2 className="mt-4 text-xl font-black">Delete batch permanently?</h2><p className="mt-2 text-sm leading-6 text-slate-500">This cannot be undone. The batch can only be deleted when it has no students. Move or remove its students first. Type <strong className="text-slate-800 dark:text-slate-100">{deleteBatch.name}</strong> to confirm.</p><input autoFocus value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} placeholder="Type the exact batch name" className={inputClass} /><div className="mt-5 flex gap-3"><button disabled={saving || deleteConfirmation !== deleteBatch.name || students.some((student) => student.batch_id === deleteBatch.id)} onClick={() => void permanentlyDeleteBatch()} className="min-h-11 flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-40">{saving ? "Deleting…" : "Delete permanently"}</button><button onClick={() => { setDeleteBatch(null); setDeleteConfirmation(""); }} className={secondaryButton}>Cancel</button></div></div></div>}

        <button type="button" onClick={openCreateBatch} className="fixed bottom-24 right-4 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-[#1c355c] px-5 py-3 text-sm font-extrabold text-white shadow-xl shadow-slate-900/20 transition active:scale-95">＋ New batch</button>
        <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs font-medium text-slate-400 dark:border-slate-800">Designed &amp; created by Sarvesh Raje</footer>
      </div>
    </main>
  );
}

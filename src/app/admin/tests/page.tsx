"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Batch = { id: string; name: string; class_level: number };
type Student = { id: string; name: string; enrolment_id: string; parent_name: string; parent_phone: string };
type TestRow = { id: string; title: string; test_date: string; max_marks: number; batch_id: string };
type ResultRow = { id?: string; student_id: string; marks_obtained: number };
const field = "mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const primary = "inline-flex min-h-12 items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-700";
const dateLabel = (value: string) => { const parts = value.split("-"); return parts.length === 3 ? parts[2] + "/" + parts[1] : value; };

export default function TestsPage() {
  const supabase = useMemo(() => createClient(), []);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [tests, setTests] = useState<TestRow[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<Record<string, string>>({});
  const [selectedResultIds, setSelectedResultIds] = useState<string[]>([]);
  const [batchId, setBatchId] = useState("");
  const [testId, setTestId] = useState("");
  const [title, setTitle] = useState("");
  const [testDate, setTestDate] = useState("");
  const [maxMarks, setMaxMarks] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [coachingName, setCoachingName] = useState("your coaching class");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { window.location.assign("/login"); return; }
    setOwnerId(auth.user.id);
    const [{ data: batchRows, error: batchError }, { data: testRows, error: testError }, { data: settings }] = await Promise.all([
      supabase.from("batches").select("id,name,class_level").eq("status", "active").order("class_level").order("name"),
      supabase.from("tests").select("id,title,test_date,max_marks,batch_id").order("test_date", { ascending: false }),
      supabase.from("settings").select("coaching_name").eq("owner_id", auth.user.id).maybeSingle()
    ]);
    if (batchError) setError(batchError.message);
    if (testError) setError(testError.message);
    setBatches((batchRows || []) as Batch[]);
    setTests((testRows || []) as TestRow[]);
    setCoachingName(settings?.coaching_name?.trim() || "your coaching class");
    setLoading(false);
  }, [supabase]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    async function loadTest() {
      setStudents([]); setResults({}); setSelectedResultIds([]);
      const selected = tests.find((item) => item.id === testId);
      if (!selected) return;
      setBatchId(selected.batch_id);
      const [{ data: studentRows, error: studentError }, { data: resultRows, error: resultError }] = await Promise.all([
        supabase.from("students").select("id,name,enrolment_id,parent_name,parent_phone").eq("batch_id", selected.batch_id).eq("is_active", true).order("name"),
        supabase.from("test_results").select("student_id,marks_obtained").eq("test_id", selected.id)
      ]);
      if (studentError) setError(studentError.message);
      if (resultError) setError(resultError.message);
      setStudents((studentRows || []) as Student[]);
      setResults(Object.fromEntries(((resultRows || []) as ResultRow[]).map((row) => [row.student_id, String(row.marks_obtained)])));
    }
    void loadTest();
  }, [testId, tests, supabase]);

  async function createTest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!batchId || !title.trim() || Number(maxMarks) <= 0) return;
    setSaving(true); setError(""); setNotice("");
    const { data, error: insertError } = await supabase.from("tests").insert({
      owner_id: ownerId, batch_id: batchId, title: title.trim(), test_date: testDate, max_marks: Number(maxMarks)
    }).select("id").single();
    setSaving(false);
    if (insertError || !data) { setError(insertError?.message || "Could not create test."); return; }
    setTitle(""); setTestId(data.id); setNotice("Test created. Enter marks below.");
    await load();
    setTestId(data.id);
  }

  async function saveResults() {
    const selected = tests.find((item) => item.id === testId);
    if (!selected) return;
    const invalid = students.find((student) => results[student.id] !== undefined && results[student.id] !== "" && (!Number.isFinite(Number(results[student.id])) || Number(results[student.id]) < 0 || Number(results[student.id]) > Number(selected.max_marks)));
    if (invalid) { setError("Marks must be between 0 and " + selected.max_marks + " for every student."); return; }
    setSaving(true); setError(""); setNotice("");
    const rows = students.filter((student) => results[student.id] !== undefined && results[student.id] !== "").map((student) => ({
      owner_id: ownerId, test_id: selected.id, student_id: student.id, marks_obtained: Number(results[student.id])
    }));
    const { error: saveError } = rows.length
      ? await supabase.from("test_results").upsert(rows, { onConflict: "test_id,student_id" })
      : { error: null };
    if (saveError) { setSaving(false); setError(saveError.message); return; }
    const blankIds = students.filter((student) => results[student.id] === undefined || results[student.id] === "").map((student) => student.id);
    if (blankIds.length) {
      const { error: clearError } = await supabase.from("test_results").delete().eq("test_id", selected.id).in("student_id", blankIds);
      if (clearError) { setSaving(false); setError("Marks were saved, but cleared entries could not be removed: " + clearError.message); return; }
    }
    setSaving(false);
    setNotice("Results saved for " + rows.length + " students.");
  }

  const selectedTest = tests.find((item) => item.id === testId);
  const ranked = students.map((student) => {
    const value = results[student.id];
    const marks = value === undefined || value === "" ? null : Number(value);
    return { ...student, marks, percentage: marks === null || !selectedTest ? null : marks / Number(selectedTest.max_marks) * 100 };
  }).sort((a, b) => (b.marks ?? -1) - (a.marks ?? -1));
  let rank = 0; let previous: number | null = null;
  const withRanks = ranked.map((student, index) => {
    if (student.marks === null) return { ...student, rank: null };
    if (previous === null || student.marks !== previous) rank = index + 1;
    previous = student.marks;
    return { ...student, rank };
  });

  async function queueResults() {
    const selected = tests.find((item) => item.id === testId);
    if (!selected) return;
    const { data: sentRows, error: sentError } = await supabase.from("message_queue").select("student_id").eq("test_id", selected.id).eq("type", "test_result").eq("sent", true);
    if (sentError) { setError(sentError.message); return; }
    const alreadySent = new Set((sentRows || []).map((row) => row.student_id));
    const recipients = withRanks.filter((student) => selectedResultIds.includes(student.id) && student.marks !== null && !alreadySent.has(student.id));
    if (!recipients.length) { setNotice("The selected results have already been sent."); return; }
    const batch = batches.find((item) => item.id === selected.batch_id);
    const { error: clearError } = await supabase.from("message_queue").delete().eq("test_id", selected.id).eq("type", "test_result").eq("sent", false);
    if (clearError) { setError(clearError.message); return; }
    const rows = recipients.map((student) => ({
      owner_id: ownerId, student_id: student.id, test_id: selected.id, type: "test_result", sent: false,
      text: "Namaste " + (student.parent_name || "Parent") + ", " + student.name + "'s result for " + selected.title + (batch ? " (" + batch.name + ")" : "") + ": " + student.marks + "/" + selected.max_marks + " (" + student.percentage?.toFixed(1) + "%). Rank: " + student.rank + ". - " + coachingName
    }));
    const { error: queueError } = await supabase.from("message_queue").insert(rows);
    if (queueError) { setError(queueError.message); return; }
    window.location.assign("/admin/messages?type=test_result&test_id=" + selected.id);
  }

  return <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7 sm:pt-9"><div className="mx-auto max-w-5xl">
    <header><a href="/admin" className="text-sm font-semibold text-indigo-600">← Teacher workspace</a><p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Assessment records</p><h1 className="mt-1 text-3xl font-black sm:text-4xl">Tests & results</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Create a batch test, enter marks quickly and share each result manually.</p></header>
    {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</p>}
    {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-lg font-extrabold">Create a test</h2>
      <form onSubmit={createTest} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Batch<select required value={batchId} onChange={(e) => setBatchId(e.target.value)} className={field}><option value="">Choose batch</option>{batches.map((b) => <option key={b.id} value={b.id}>Class {b.class_level} · {b.name}</option>)}</select></label>
        <label className="text-sm font-semibold">Test name<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Algebra chapter test" className={field}/></label>
        <label className="text-sm font-semibold">Test date<input required type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} className={field}/></label>
        <label className="text-sm font-semibold">Maximum marks<input required type="number" min="1" step="0.5" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} className={field}/></label>
        <button disabled={saving || !batches.length} className={primary + " sm:col-span-2"}>{saving ? "Creating…" : "Create test"}</button>
      </form>
    </section>
    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <label className="block text-sm font-bold">Open existing test<select value={testId} onChange={(e) => setTestId(e.target.value)} className={field}><option value="">Choose a test</option>{tests.map((test) => <option key={test.id} value={test.id}>{test.title} · {dateLabel(test.test_date)}</option>)}</select></label>
      {!loading && !tests.length && <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500 dark:border-slate-700">No tests yet. Create the first test above.</p>}
    </section>
    {selectedTest && <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold">{selectedTest.title}</h2><p className="text-xs text-slate-500">{dateLabel(selectedTest.test_date)} · Out of {selectedTest.max_marks}</p></div><div className="flex flex-wrap gap-2"><button onClick={() => void saveResults()} disabled={saving || !students.length} className={primary}>{saving ? "Saving…" : "Save marks"}</button><button onClick={() => setSelectedResultIds(selectedResultIds.length===students.length?[]:students.map(student=>student.id))} className={secondary}>{selectedResultIds.length===students.length?"Clear selection":"Select all"}</button><button onClick={() => void queueResults()} disabled={saving || !selectedResultIds.length} className={secondary}>Send results</button></div></div>
      {!students.length ? <p className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">No active students in this batch yet.</p> : <div className="mt-4 space-y-2">
        {withRanks.map((student) => <div key={student.id} className="grid grid-cols-[24px_minmax(0,1fr)_88px] items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800 sm:grid-cols-[24px_minmax(0,1fr)_100px_76px]">
          <input aria-label={"Select "+student.name+" for result message"} type="checkbox" checked={selectedResultIds.includes(student.id)} onChange={e=>setSelectedResultIds(old=>e.target.checked?[...old,student.id]:old.filter(id=>id!==student.id))}/><div className="min-w-0"><p className="truncate text-sm font-bold">{student.name}</p><p className="text-xs text-slate-500">{student.enrolment_id}</p></div>
          <input aria-label={"Marks for " + student.name} type="number" min="0" max={selectedTest.max_marks} step="0.5" inputMode="decimal" placeholder="Marks" value={results[student.id] ?? ""} onChange={(e) => setResults((current) => ({ ...current, [student.id]: e.target.value }))} className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-center text-sm font-bold dark:border-slate-700 dark:bg-slate-950"/>
          <div className="col-span-2 flex items-center justify-between text-xs font-semibold text-slate-500 sm:col-span-1 sm:block"><span>{student.percentage === null ? "—" : student.percentage.toFixed(1) + "%"}</span><span className="sm:ml-2">{student.rank === null ? "Unranked" : "#" + student.rank}</span></div>
        </div>)}
      </div>}
      <p className="mt-3 text-xs text-slate-500">Percentage and rank update as marks are entered. Send results opens the Message Center for review.</p>
    </section>}
    <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400 dark:border-slate-800">Designed &amp; created by Sarvesh Raje</footer>
  </div></main>;
}

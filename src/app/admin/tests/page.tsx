"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Batch = { id: string; class_level: number; name: string; whatsapp_group_url: string | null };
type Student = { id: string; name: string; enrolment_id: string; batch_id: string; report_token: string };
type Test = { id: string; title: string; test_date: string; max_marks: number; topic: string | null; batch_ids: string[] };
type Mark = { student_id: string; marks: number | null; absent: boolean };
type Format = "marks" | "summary" | "announcement";

const field = "mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-950";
const primary = "inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-700";
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

export default function TestsPage() {
  const supabase = useMemo(() => createClient(), []);
  const [ownerId, setOwnerId] = useState("");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [absent, setAbsent] = useState<string[]>([]);
  const [selectedTestId, setSelectedTestId] = useState("");
  const [newName, setNewName] = useState("");
  const [newDate, setNewDate] = useState(today());
  const [maxMarks, setMaxMarks] = useState("100");
  const [topic, setTopic] = useState("");
  const [newBatchIds, setNewBatchIds] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [format, setFormat] = useState<Format>("marks");
  const [coachingName, setCoachingName] = useState("MV²");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { window.location.assign("/login"); return; }
    setOwnerId(auth.user.id);
    const [batchResult, testResult, settingResult] = await Promise.all([
      supabase.from("batches").select("id,class_level,name,whatsapp_group_url").eq("status", "active").order("class_level").order("name"),
      supabase.from("tests").select("id,title,test_date,max_marks,topic").order("test_date", { ascending: false }),
      supabase.from("settings").select("coaching_name").maybeSingle()
    ]);
    if (batchResult.error || testResult.error) setError(batchResult.error?.message || testResult.error?.message || "Could not load records.");
    const batchRows = (batchResult.data || []) as Batch[];
    const testRows = testResult.data || [];
    const links = testRows.length ? await supabase.from("test_batches").select("test_id,batch_id").in("test_id", testRows.map((t) => t.id)) : { data: [], error: null };
    if (links.error) setError(links.error.message);
    const idsByTest = new Map<string, string[]>();
    for (const row of links.data || []) idsByTest.set(row.test_id, [...(idsByTest.get(row.test_id) || []), row.batch_id]);
    const mapped = testRows.map((t) => ({ ...t, batch_ids: idsByTest.get(t.id) || [] })) as Test[];
    setBatches(batchRows);
    setTests(mapped);
    setCoachingName(settingResult.data?.coaching_name || "MV²");
    setNewBatchIds((current) => current.length ? current : batchRows.map((b) => b.id));
    if (!selectedTestId && mapped.length) setSelectedTestId(mapped[0].id);
    if (selectedTestId && !mapped.some((t) => t.id === selectedTestId)) setSelectedTestId(mapped[0]?.id || "");
    setLoading(false);
  }, [supabase, selectedTestId]);

  useEffect(() => { void load(); }, [load]);

  const selectedTest = tests.find((test) => test.id === selectedTestId) || null;
  const selectedBatches = batches.filter((batch) => selectedTest?.batch_ids.includes(batch.id));
  const groups = selectedBatches.filter((batch) => Boolean(batch.whatsapp_group_url));

  const loadRegister = useCallback(async () => {
    if (!selectedTest) { setStudents([]); setMarks({}); setAbsent([]); return; }
    if (!selectedTest.batch_ids.length) { setStudents([]); return; }
    const [{ data: studentRows, error: studentError }, { data: markRows, error: markError }] = await Promise.all([
      supabase.from("students").select("id,name,enrolment_id,batch_id,report_token").in("batch_id", selectedTest.batch_ids).eq("is_active", true).order("name"),
      supabase.from("test_marks").select("student_id,marks,absent").eq("test_id", selectedTest.id)
    ]);
    if (studentError || markError) { setError(studentError?.message || markError?.message || "Could not load marks."); return; }
    setStudents((studentRows || []) as Student[]);
    const map: Record<string, string> = {};
    const absentIds: string[] = [];
    for (const row of (markRows || []) as Mark[]) {
      if (row.absent) absentIds.push(row.student_id);
      else if (row.marks !== null) map[row.student_id] = String(row.marks);
    }
    setMarks(map); setAbsent(absentIds);
    setSelectedGroups((current) => current.length ? current.filter((id) => groups.some((g) => g.id === id)) : groups.map((g) => g.id));
  }, [selectedTest?.id, selectedTest?.batch_ids.join(","), supabase]);

  useEffect(() => { void loadRegister(); }, [loadRegister]);

  async function createTest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newBatchIds.length) { setError("Choose at least one batch."); return; }
    const maximum = Number(maxMarks);
    if (!newName.trim() || !Number.isFinite(maximum) || maximum <= 0) { setError("Enter a test name and valid maximum marks."); return; }
    setSaving(true); setError(""); setNotice("");
    const { data, error: insertError } = await supabase.from("tests").insert({
      owner_id: ownerId, title: newName.trim(), name: newName.trim(), test_date: newDate, date: newDate,
      max_marks: maximum, topic: topic.trim() || null, batch_id: newBatchIds[0] || null
    }).select("id").single();
    if (insertError || !data) { setSaving(false); setError(insertError?.message || "Could not create test."); return; }
    const { error: batchError } = await supabase.from("test_batches").insert(newBatchIds.map((batch_id) => ({ owner_id: ownerId, test_id: data.id, batch_id })));
    if (batchError) { setSaving(false); setError(batchError.message); return; }
    setNewName(""); setTopic(""); setSaving(false); setSelectedTestId(data.id); setNotice("Test created. Enter marks below."); await load();
  }

  async function saveMarks() {
    if (!selectedTest) return;
    setSaving(true); setError(""); setNotice("");
    const rows = students.filter((student) => absent.includes(student.id) || marks[student.id] !== undefined && marks[student.id] !== "").map((student) => {
      const isAbsent = absent.includes(student.id);
      const value = isAbsent ? null : Number(marks[student.id]);
      return { owner_id: ownerId, test_id: selectedTest.id, student_id: student.id, marks: value, absent: isAbsent };
    });
    const invalid = rows.find((row) => !row.absent && (row.marks === null || !Number.isFinite(row.marks) || row.marks < 0 || row.marks > Number(selectedTest.max_marks)));
    if (invalid) { setSaving(false); setError("Marks must be between 0 and " + selectedTest.max_marks + "."); return; }
    if (rows.length) {
      const { error: saveError } = await supabase.from("test_marks").upsert(rows, { onConflict: "test_id,student_id" });
      if (saveError) { setSaving(false); setError(saveError.message); return; }
    }
    const savedIds = rows.map((row) => row.student_id);
    const blankIds = students.filter((student) => !savedIds.includes(student.id)).map((student) => student.id);
    if (blankIds.length) {
      const { error: deleteError } = await supabase.from("test_marks").delete().eq("test_id", selectedTest.id).in("student_id", blankIds);
      if (deleteError) { setSaving(false); setError(deleteError.message); return; }
    }
    setSaving(false); setNotice("Marks saved."); await loadRegister();
  }

  const ranked = useMemo(() => {
    const list = students.map((student) => ({
      ...student,
      batchName: batches.find((batch) => batch.id === student.batch_id)?.name || "Batch",
      value: absent.includes(student.id) || marks[student.id] === undefined || marks[student.id] === "" ? null : Number(marks[student.id])
    }));
    const assignRanks = (items: typeof list) => {
      const sorted = [...items].filter((item) => item.value !== null).sort((a, b) => (b.value || 0) - (a.value || 0));
      let last: number | null = null, rank = 0;
      const ranks = new Map<string, number>();
      sorted.forEach((item, index) => { if (last === null || item.value !== last) rank = index + 1; ranks.set(item.id, rank); last = item.value; });
      return ranks;
    };
    const overall = assignRanks(list);
    const byBatch = new Map<string, Map<string, number>>();
    for (const batch of selectedBatches) byBatch.set(batch.id, assignRanks(list.filter((student) => student.batch_id === batch.id)));
    return list.map((item) => ({ ...item, overallRank: overall.get(item.id) ?? null, batchRank: byBatch.get(item.batch_id)?.get(item.id) ?? null, percentage: item.value === null || !selectedTest ? null : item.value / Number(selectedTest.max_marks) * 100 }));
  }, [students, batches, marks, absent, selectedBatches, selectedTest]);

  function resultText(batch: Batch): string {
    if (!selectedTest) return "";
    const rows = ranked.filter((student) => student.batch_id === batch.id);
    const scored = rows.filter((student) => student.value !== null).sort((a, b) => (b.value || 0) - (a.value || 0));
    const absentCount = absent.filter((id) => rows.some((student) => student.id === id)).length;
    if (format === "announcement") return selectedTest.title + " results are out. Report cards will be shared.";
    if (format === "marks") return selectedTest.title + " results - " + batch.name + ": " + scored.map((student) => student.name + " " + student.value + "/" + selectedTest.max_marks).join(", ") + ". - " + coachingName;
    const average = scored.length ? (scored.reduce((sum, student) => sum + (student.value || 0), 0) / scored.length).toFixed(1) : "—";
    const top = scored.slice(0, 3).map((student) => student.name + " " + student.value + "/" + selectedTest.max_marks).join(", ") || "No scores recorded";
    return selectedTest.title + " summary - " + batch.name + ": max " + selectedTest.max_marks + ", class average " + average + ", top 3: " + top + ", absent: " + absentCount + ". - " + coachingName;
  }

  async function prepareResults() {
    if (!selectedTest || !selectedGroups.length) { setError("Choose at least one linked group."); return; }
    setSaving(true); setError(""); setNotice("");
    const { data: message, error: messageError } = await supabase.from("group_messages").insert({
      owner_id: ownerId, type: "result", text: selectedTest.title + " results"
    }).select("id").single();
    if (messageError || !message) { setSaving(false); setError(messageError?.message || "Could not prepare result message."); return; }
    const targets = groups.filter((batch) => selectedGroups.includes(batch.id)).map((batch) => ({
      owner_id: ownerId, group_message_id: message.id, batch_id: batch.id, text: resultText(batch)
    }));
    const { error: targetError } = await supabase.from("group_message_targets").insert(targets);
    setSaving(false);
    if (targetError) { setError(targetError.message); return; }
    window.location.assign("/admin/messages?message_id=" + message.id);
  }

  return <main className="min-h-screen bg-slate-50 px-4 pb-12 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7 sm:pt-9"><div className="mx-auto max-w-5xl">
    <header><Link href="/admin" className="text-sm font-semibold text-indigo-600">← Teacher workspace</Link><p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Assessment records</p><h1 className="mt-1 text-3xl font-black sm:text-4xl">Tests & results</h1><p className="mt-2 text-sm text-slate-500">Create a test for one or more batches, enter marks and prepare group updates.</p></header>
    {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-lg font-extrabold">Create test</h2><form onSubmit={createTest} className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-semibold">Test name<input required value={newName} onChange={(e) => setNewName(e.target.value)} className={field}/></label>
      <label className="text-sm font-semibold">Test date<input required type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className={field}/></label>
      <label className="text-sm font-semibold">Maximum marks<input required type="number" min="1" step="0.5" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} className={field}/></label>
      <label className="text-sm font-semibold">Topic (optional)<input value={topic} onChange={(e) => setTopic(e.target.value)} className={field}/></label>
      <div className="sm:col-span-2"><p className="text-sm font-semibold">Select batches</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{batches.map((batch) => <label key={batch.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><input type="checkbox" checked={newBatchIds.includes(batch.id)} onChange={(e) => setNewBatchIds((old) => e.target.checked ? [...old, batch.id] : old.filter((id) => id !== batch.id))}/><span>Class {batch.class_level} · {batch.name}</span></label>)}</div></div>
      <button disabled={saving || loading} className={primary + " sm:col-span-2"}>{saving ? "Saving…" : "Create test"}</button>
    </form></section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-extrabold">Test records</h2><select value={selectedTestId} onChange={(e) => setSelectedTestId(e.target.value)} className={field + " max-w-xs"}><option value="">Choose test</option>{tests.map((test) => <option key={test.id} value={test.id}>{test.title} · {test.test_date}</option>)}</select></div>
      {!selectedTest ? <p className="mt-5 rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">No test selected. Create a test to begin.</p> : <><div className="mt-4 flex flex-wrap justify-between gap-3"><div><h3 className="font-bold">{selectedTest.title}</h3><p className="text-xs text-slate-500">{selectedTest.test_date} · Out of {selectedTest.max_marks} · {selectedTest.topic || "No topic added"}</p></div><button type="button" onClick={() => void saveMarks()} disabled={saving || !students.length} className={primary}>{saving ? "Saving…" : "Save marks"}</button></div>
      {!students.length ? <p className="mt-5 rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">No active students in the selected batches yet.</p> : <div className="mt-4 space-y-5">{selectedBatches.map((batch) => <div key={batch.id}><h4 className="mb-2 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">Class {batch.class_level} · {batch.name}</h4><div className="space-y-2">{ranked.filter((student) => student.batch_id === batch.id).map((student) => <div key={student.id} className="grid grid-cols-[1fr_92px_74px] items-center gap-2 rounded-xl border border-slate-100 p-3 dark:border-slate-800"><div className="min-w-0"><p className="truncate text-sm font-bold">{student.name}</p><p className="text-[11px] text-slate-500">{student.enrolment_id} · Batch rank {student.batchRank ?? "—"} · Overall {student.overallRank ?? "—"}</p><Link href={"/report/" + student.report_token} className="text-[11px] font-semibold text-indigo-600">Report card</Link></div><input aria-label={"Marks for " + student.name} type="number" min="0" max={selectedTest.max_marks} step="0.5" disabled={absent.includes(student.id)} value={marks[student.id] ?? ""} onChange={(e) => setMarks((old) => ({ ...old, [student.id]: e.target.value }))} placeholder="Marks" className="min-h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-center text-sm font-bold dark:border-slate-700 dark:bg-slate-950"/><label className="flex items-center gap-1 text-xs font-semibold"><input type="checkbox" checked={absent.includes(student.id)} onChange={(e) => { setAbsent((old) => e.target.checked ? [...old, student.id] : old.filter((id) => id !== student.id)); if (e.target.checked) setMarks((old) => { const next = { ...old }; delete next[student.id]; return next; }); }}/>Absent</label></div>)}</div></div>)}</div>}
      <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800"><h3 className="font-extrabold">Send results to groups</h3><label className="mt-3 block text-sm font-semibold">Message format<select value={format} onChange={(e) => setFormat(e.target.value as Format)} className={field}><option value="marks">Marks list</option><option value="summary">Summary</option><option value="announcement">Announcement only</option></select></label>{format === "marks" && <p className="mt-2 text-xs text-amber-700">Privacy note: a marks list is visible to everyone in the group.</p>}<div className="mt-3 space-y-2">{selectedBatches.map((batch) => <label key={batch.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><input type="checkbox" disabled={!batch.whatsapp_group_url} checked={selectedGroups.includes(batch.id)} onChange={(e) => setSelectedGroups((old) => e.target.checked ? [...old, batch.id] : old.filter((id) => id !== batch.id))}/><span className={!batch.whatsapp_group_url ? "text-slate-400" : ""}>Class {batch.class_level} · {batch.name}{batch.whatsapp_group_url ? " · Group linked" : " · Add group link in Batches"}</span></label>)}</div><button type="button" onClick={() => void prepareResults()} disabled={saving || !selectedGroups.length} className={primary + " mt-4 w-full"}>Send results to selected groups ({selectedGroups.length})</button></div></>}
    </section>
    <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
  </div></main>;
}

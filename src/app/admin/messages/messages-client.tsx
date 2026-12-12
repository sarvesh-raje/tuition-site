"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Batch = { id: string; class_level: number; name: string; whatsapp_group_url: string | null; status: "active" | "archived" };
type Message = { id: string; type: "absent" | "cancelled" | "result" | "announcement"; text: string; created_at: string; current_target_index: number; completed_at: string | null };
type Target = { id: string; group_message_id: string; batch_id: string; status: "pending" | "sent" | "skipped"; sent_at: string | null; text: string | null; position: number };
type Settings = { coaching_name: string | null; teacher_phone: string | null };
type Props = { initialMessageId?: string };

const panel = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900";
const primary = "inline-flex min-h-12 items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-40";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-700";
const field = "mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
const progressKey = (id: string) => "mv2-group-message-" + id;
const activeMessageKey = "mv2-active-group-message";

export default function MessagesClient({ initialMessageId = "" }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  const [ownerId, setOwnerId] = useState("");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [settings, setSettings] = useState<Settings>({ coaching_name: "MV²", teacher_phone: "" });
  const [messages, setMessages] = useState<Message[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);
  const [activeMessageId, setActiveMessageId] = useState(initialMessageId);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [messageType, setMessageType] = useState<Message["type"]>("announcement");
  const [draftText, setDraftText] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentText, setCurrentText] = useState("");
  const [mode, setMode] = useState<"compose" | "review" | "guide" | "summary">("compose");
  const [didReturn, setDidReturn] = useState(false);
  const [copyFallback, setCopyFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { window.location.assign("/login"); return; }
    setOwnerId(auth.user.id);
    const [batchResult, settingResult, messageResult] = await Promise.all([
      supabase.from("batches").select("id,class_level,name,whatsapp_group_url,status").order("class_level").order("name"),
      supabase.from("settings").select("coaching_name,teacher_phone").maybeSingle(),
      supabase.from("group_messages").select("id,type,text,created_at,current_target_index,completed_at").order("created_at", { ascending: false }).limit(40)
    ]);
    if (batchResult.error || settingResult.error || messageResult.error) {
      setError(batchResult.error?.message || settingResult.error?.message || messageResult.error?.message || "Could not load the Message Center.");
      setLoading(false); return;
    }
    const batchRows = (batchResult.data || []) as Batch[];
    const messageRows = (messageResult.data || []) as Message[];
    const targetResult = messageRows.length ? await supabase.from("group_message_targets").select("id,group_message_id,batch_id,status,sent_at,text,position").in("group_message_id", messageRows.map((m) => m.id)).order("position") : { data: [], error: null };
    if (targetResult.error) setError(targetResult.error.message);
    setBatches(batchRows); setSettings({ coaching_name: settingResult.data?.coaching_name || "MV²", teacher_phone: settingResult.data?.teacher_phone || "" });
    setMessages(messageRows); setTargets((targetResult.data || []) as Target[]);
    let restoreMessageId = initialMessageId;
    if (!restoreMessageId) { try { restoreMessageId = window.localStorage.getItem(activeMessageKey) || ""; } catch { /* Ignore unavailable local storage. */ } }
    if (restoreMessageId) {
      const initial = messageRows.find((message) => message.id === restoreMessageId);
      if (initial) {
        const initialTargets = ((targetResult.data || []) as Target[]).filter((target) => target.group_message_id === restoreMessageId).sort((a, b) => a.position - b.position);
        const firstPending = initialTargets.findIndex((target) => target.status === "pending");
        setActiveMessageId(restoreMessageId);
        try { window.localStorage.setItem(activeMessageKey, restoreMessageId); } catch { /* Ignore unavailable local storage. */ }
        setCurrentIndex(initial.current_target_index ?? (firstPending < 0 ? 0 : firstPending));
        setMode(initial.completed_at ? "summary" : "review");
      }
    }
    setLoading(false);
  }, [supabase, initialMessageId]);

  useEffect(() => { void load(); }, [load]);

  const activeMessage = messages.find((message) => message.id === activeMessageId) || null;
  const activeTargets = targets.filter((target) => target.group_message_id === activeMessageId).sort((a, b) => a.position - b.position);
  const currentTarget = activeTargets[currentIndex] || null;
  const currentBatch = currentTarget ? batches.find((batch) => batch.id === currentTarget.batch_id) || null : null;
  const currentTargetText = currentTarget?.text || activeMessage?.text || "";
  const linkedBatches = batches.filter((batch) => batch.status === "active" && Boolean(batch.whatsapp_group_url));
  const visibleBatches = batches.filter((batch) => batch.status === "active");
  const sentCount = activeTargets.filter((target) => target.status === "sent").length;
  const skippedCount = activeTargets.filter((target) => target.status === "skipped").length;
  const pendingCount = activeTargets.filter((target) => target.status === "pending").length;

  useEffect(() => {
    if (mode === "guide" && currentTarget?.id) setCurrentText(currentTargetText);
  }, [mode, currentTarget?.id, currentTargetText]);

  useEffect(() => {
    if (copyFallback) { fallbackRef.current?.focus(); fallbackRef.current?.select(); }
  }, [copyFallback]);

  useEffect(() => {
    if (!activeMessageId) return;
    const checkReturn = () => {
      if (document.visibilityState !== "visible") return;
      try {
        const raw = window.localStorage.getItem(progressKey(activeMessageId));
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.waiting === true || saved.returned === true && saved.index === currentIndex) {
            window.localStorage.setItem(progressKey(activeMessageId), JSON.stringify({ index: currentIndex, waiting: false, returned: true }));
            setDidReturn(true);
          }
        }
      } catch { /* Ignore unavailable local storage. */ }
    };
    window.addEventListener("pageshow", checkReturn);
    window.addEventListener("focus", checkReturn);
    document.addEventListener("visibilitychange", checkReturn);
    checkReturn();
    return () => {
      window.removeEventListener("pageshow", checkReturn);
      window.removeEventListener("focus", checkReturn);
      document.removeEventListener("visibilitychange", checkReturn);
    };
  }, [activeMessageId, currentIndex]);

  function replacePlaceholders(text: string, batch: Batch) {
    return text.replaceAll("{batch}", batch.name).replaceAll("{coaching_name}", settings.coaching_name || "MV²").replaceAll("{teacher_phone}", settings.teacher_phone || "");
  }

  async function startSending() {
    setError(""); setNotice(""); setSaving(true);
    if (!selectedGroups.length || !draftText.trim()) { setSaving(false); setError("Choose at least one group and write a message."); return; }
    const { data: message, error: messageError } = await supabase.from("group_messages").insert({
      owner_id: ownerId, type: messageType, text: draftText.trim(), current_target_index: 0
    }).select("id,type,text,created_at,current_target_index,completed_at").single();
    if (messageError || !message) { setSaving(false); setError(messageError?.message || "Could not save this message."); return; }
    const chosen = batches.filter((batch) => selectedGroups.includes(batch.id) && batch.whatsapp_group_url);
    const targetRows = chosen.map((batch, index) => ({
      owner_id: ownerId, group_message_id: message.id, batch_id: batch.id, position: index,
      status: "pending", text: replacePlaceholders(draftText.trim(), batch)
    }));
    const { data: inserted, error: targetError } = await supabase.from("group_message_targets").insert(targetRows).select("id,group_message_id,batch_id,status,sent_at,text,position");
    if (targetError) { setSaving(false); setError(targetError.message); return; }
    setMessages((old) => [message as Message, ...old]); setTargets((old) => [...old, ...((inserted || []) as Target[])]);
    setActiveMessageId(message.id); try { window.localStorage.setItem(activeMessageKey, message.id); } catch { /* Ignore unavailable local storage. */ } setCurrentIndex(0); setMode("review"); setDidReturn(false); setCopyFallback(false); setSaving(false);
  }

  function navigateToCurrentGroup() {
    if (!currentBatch?.whatsapp_group_url || currentBatch.status !== "active") return;
    try { window.localStorage.setItem(progressKey(activeMessageId), JSON.stringify({ index: currentIndex, waiting: true })); } catch { /* The database position remains authoritative. */ }
    window.location.assign(currentBatch.whatsapp_group_url);
  }

  async function openCurrentGroup() {
    if (!currentTarget || !currentBatch?.whatsapp_group_url || currentBatch.status !== "active") return;
    try {
      await navigator.clipboard.writeText(currentText);
      setCopyFallback(false);
      navigateToCurrentGroup();
    } catch {
      setCopyFallback(true);
      setNotice("The message is selected. Copy it, then tap Open group.");
    }
  }

  async function copyFallbackAndOpen() {
    if (!currentBatch?.whatsapp_group_url || currentBatch.status !== "active") return;
    try {
      await navigator.clipboard.writeText(currentText);
      setCopyFallback(false);
      window.localStorage.setItem(progressKey(activeMessageId), JSON.stringify({ index: currentIndex, waiting: true }));
      window.location.assign(currentBatch.whatsapp_group_url);
    } catch {
      fallbackRef.current?.focus(); fallbackRef.current?.select();
      setNotice("The message is selected. Copy it, then tap Open group.");
    }
  }

  async function saveCurrentText() {
    if (!currentTarget) return;
    const { error: updateError } = await supabase.from("group_message_targets").update({ text: currentText }).eq("id", currentTarget.id);
    if (updateError) { setError(updateError.message); return; }
    setTargets((old) => old.map((item) => item.id === currentTarget.id ? { ...item, text: currentText } : item));
    setNotice("Message updated.");
  }

  async function completeCurrent(status: "sent" | "skipped") {
    if (!currentTarget || !activeMessage) return;
    setSaving(true); setError("");
    const nextPending = activeTargets.findIndex((target, index) => index > currentIndex && target.status === "pending");
    const nextIndex = nextPending < 0 ? activeTargets.length : nextPending;
    const { error: targetError } = await supabase.from("group_message_targets").update({ status, sent_at: status === "sent" ? new Date().toISOString() : null }).eq("id", currentTarget.id);
    if (targetError) { setSaving(false); setError(targetError.message); return; }
    const completed = nextPending < 0;
    const { error: messageError } = await supabase.from("group_messages").update({ current_target_index: nextIndex, completed_at: completed ? new Date().toISOString() : null }).eq("id", activeMessage.id);
    if (messageError) { setSaving(false); setError(messageError.message); return; }
    setTargets((old) => old.map((item) => item.id === currentTarget.id ? { ...item, status, sent_at: status === "sent" ? new Date().toISOString() : null } : item));
    setMessages((old) => old.map((item) => item.id === activeMessage.id ? { ...item, current_target_index: nextIndex, completed_at: completed ? new Date().toISOString() : null } : item));
    setCurrentIndex(nextIndex); setDidReturn(false); setCopyFallback(false); setSaving(false);
    try { window.localStorage.setItem(progressKey(activeMessage.id), JSON.stringify({ index: nextIndex, waiting: false, returned: false })); } catch { /* Ignore unavailable local storage. */ }
    if (completed) setMode("summary");
  }

  async function retrySkipped() {
    if (!activeMessage || !skippedCount) return;
    const skipped = activeTargets.filter((target) => target.status === "skipped");
    const { error: retryError } = await supabase.from("group_message_targets").update({ status: "pending", sent_at: null }).eq("group_message_id", activeMessage.id).eq("status", "skipped");
    if (retryError) { setError(retryError.message); return; }
    const firstIndex = Math.min(...skipped.map((target) => target.position));
    const { error: messageError } = await supabase.from("group_messages").update({ current_target_index: firstIndex, completed_at: null }).eq("id", activeMessage.id);
    if (messageError) { setError(messageError.message); return; }
    setTargets((old) => old.map((target) => target.group_message_id === activeMessage.id && target.status === "skipped" ? { ...target, status: "pending", sent_at: null } : target));
    setMessages((old) => old.map((message) => message.id === activeMessage.id ? { ...message, current_target_index: firstIndex, completed_at: null } : message));
    setCurrentIndex(firstIndex); setMode("guide"); setDidReturn(false); setNotice("Skipped groups are ready to retry.");
  }

  async function selectClass(level: number) {
    const ids = linkedBatches.filter((batch) => batch.class_level === level).map((batch) => batch.id);
    setSelectedGroups((old) => Array.from(new Set([...old, ...ids])));
  }

  function openMessage(message: Message) {
    setActiveMessageId(message.id);
    try { window.localStorage.setItem(activeMessageKey, message.id); } catch { /* Ignore unavailable local storage. */ }
    setCurrentIndex(Math.max(0, Math.min(message.current_target_index || 0, targets.filter((target) => target.group_message_id === message.id).length - 1)));
    setMode(message.completed_at ? "summary" : "review");
    setDidReturn(false); setCopyFallback(false); setError("");
  }

  const history = messages.map((message) => {
    const reached = targets.filter((target) => target.group_message_id === message.id);
    return { ...message, reached, sent: reached.filter((target) => target.status === "sent").length, skipped: reached.filter((target) => target.status === "skipped").length };
  });

  return <main className="min-h-screen bg-slate-50 px-4 pb-14 pt-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7 sm:pt-9"><div className="mx-auto max-w-5xl">
    <header><Link href="/admin" className="text-sm font-semibold text-indigo-600">← Teacher workspace</Link><p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Group communication</p><h1 className="mt-1 text-3xl font-black sm:text-4xl">Message Center</h1><p className="mt-2 text-sm text-slate-500">Review one message, choose the groups, then copy and send manually. Nothing is sent automatically.</p></header>
    {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {loading ? <div className={panel + " mt-6 animate-pulse py-12 text-center text-sm text-slate-500"}>Loading groups and message history…</div> : <>
      {mode === "compose" && <section className={panel + " mt-6"}><h2 className="text-lg font-extrabold">Compose a group message</h2><label className="mt-4 block text-sm font-semibold">Message type<select value={messageType} onChange={(e) => setMessageType(e.target.value as Message["type"])} className={field}><option value="absent">Absent list</option><option value="cancelled">Class cancellation</option><option value="result">Results</option><option value="announcement">Write announcement</option></select></label><label className="mt-4 block text-sm font-semibold">Message<textarea rows={5} value={draftText} onChange={(e) => setDraftText(e.target.value)} placeholder="Write your message… Use {batch}, {coaching_name}, {teacher_phone} where needed." className={field}/></label><p className="mt-2 text-xs text-slate-500">Placeholders: {"{batch}"}, {"{coaching_name}"}, {"{teacher_phone}"}.</p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><h3 className="font-extrabold">Choose target groups</h3><span className="text-sm font-bold text-indigo-700">{selectedGroups.length} selected</span></div><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => setSelectedGroups(linkedBatches.map((batch) => batch.id))} className={secondary}>Select all groups</button>{[6,7,8,9,10].map((level) => <button key={level} type="button" onClick={() => void selectClass(level)} className={secondary}>Class {level}</button>)}</div><div className="mt-4 space-y-2">{visibleBatches.map((batch) => <div key={batch.id} className={"flex items-center justify-between gap-3 rounded-xl border p-3 " + (batch.whatsapp_group_url ? "border-slate-200 dark:border-slate-700" : "border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950")}><label className="flex min-w-0 items-center gap-3 text-sm"><input type="checkbox" disabled={!batch.whatsapp_group_url} checked={selectedGroups.includes(batch.id)} onChange={(e) => setSelectedGroups((old) => e.target.checked ? [...old, batch.id] : old.filter((id) => id !== batch.id))}/><span className="min-w-0"><b>Class {batch.class_level} · {batch.name}</b><span className="block text-xs text-slate-500">{batch.whatsapp_group_url ? "Group linked" : "No group link added"}</span></span></label>{!batch.whatsapp_group_url && <Link href={"/admin/batches?edit=" + batch.id} className="shrink-0 text-xs font-bold text-indigo-600">Add group link</Link>}</div>)}</div><button type="button" onClick={() => void startSending()} disabled={saving || !selectedGroups.length || !draftText.trim()} className={primary + " mt-5 w-full"}>Send to selected groups ({selectedGroups.length})</button></section>}

      {activeMessage && mode !== "compose" && <section className={panel + " mt-6"}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">{activeMessage.type}</p><h2 className="mt-1 text-lg font-extrabold">{activeMessage.text}</h2></div><button type="button" onClick={() => { setMode("compose"); setActiveMessageId(""); setDraftText(""); setSelectedGroups([]); setDidReturn(false); setCopyFallback(false); }} className={secondary}>New message</button></div>
        {mode === "review" && <><div className="mt-5 space-y-2">{activeTargets.map((target) => { const batch = batches.find((item) => item.id === target.batch_id); return <div key={target.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><span className="font-semibold">Class {batch?.class_level} · {batch?.name || "Batch"}</span><span className={"text-xs font-bold " + (target.status === "sent" ? "text-emerald-600" : target.status === "skipped" ? "text-amber-600" : "text-slate-500")}>{target.status}</span></div>; })}</div><button type="button" onClick={() => { const index = activeTargets.findIndex((target) => target.status === "pending"); if (index < 0) setMode("summary"); else { setCurrentIndex(index); setMode("guide"); } }} disabled={!pendingCount} className={primary + " mt-5 w-full"}>Start guided sending ({pendingCount} remaining)</button></>}
        {mode === "guide" && currentTarget && <><div className="mt-5"><div className="flex items-center justify-between text-xs font-bold text-slate-500"><span>Group {currentIndex + 1} of {activeTargets.length}</span><span>{sentCount} sent · {skippedCount} skipped</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: ((currentIndex + 1) / Math.max(1, activeTargets.length) * 100) + "%" }}/></div></div><div className="mt-5 rounded-2xl bg-indigo-50 p-4 dark:bg-indigo-950/40"><p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Current group</p><h3 className="mt-1 text-xl font-black">{currentBatch?.name || "Selected batch"}</h3><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Class {currentBatch?.class_level}</p></div><label className="mt-4 block text-sm font-semibold">Message for this group<textarea rows={5} value={currentText} onChange={(e) => setCurrentText(e.target.value)} className={field}/></label><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => void saveCurrentText()} className={secondary}>Save edit</button>{currentBatch?.status === "active" && currentBatch.whatsapp_group_url ? <button type="button" onClick={openCurrentGroup} className={primary}>Copy message & open group</button> : <Link href={currentBatch ? "/admin/batches?edit=" + currentBatch.id : "/admin/batches"} className={secondary}>Add group link</Link>}</div>{copyFallback && <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3"><p className="text-sm font-bold text-amber-900">Clipboard access was blocked.</p><textarea ref={fallbackRef} readOnly value={currentText} rows={4} className={field + " bg-white"}/><div className="mt-2 flex gap-2"><button type="button" onClick={() => void copyFallbackAndOpen()} className={primary}>Copy</button><button type="button" onClick={() => { fallbackRef.current?.focus(); fallbackRef.current?.select(); }} className={secondary}>Select text</button><button type="button" onClick={navigateToCurrentGroup} className={secondary}>Open group</button></div></div>}<p className="mt-3 text-xs text-slate-500">Paste the copied message in the group and tap Send.</p>{didReturn && <div className="mt-5 rounded-2xl border border-indigo-200 bg-white p-4 dark:border-indigo-900 dark:bg-slate-950"><h3 className="text-lg font-extrabold">Did you send it?</h3><div className="mt-3 grid grid-cols-2 gap-3"><button type="button" disabled={saving} onClick={() => void completeCurrent("sent")} className="min-h-14 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white">Yes, sent</button><button type="button" disabled={saving} onClick={() => void completeCurrent("skipped")} className="min-h-14 rounded-xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-white">Skip</button></div></div>}</>}
        {mode === "summary" && <div className="mt-5 rounded-2xl bg-slate-50 p-5 dark:bg-slate-800"><h3 className="text-xl font-black">Sending summary</h3><div className="mt-3 grid grid-cols-2 gap-3"><div><p className="text-xs text-slate-500">Sent</p><p className="text-3xl font-black text-emerald-600">{sentCount}</p></div><div><p className="text-xs text-slate-500">Skipped</p><p className="text-3xl font-black text-amber-600">{skippedCount}</p></div></div>{skippedCount > 0 && <button type="button" onClick={() => void retrySkipped()} className={primary + " mt-4 w-full"}>Retry skipped</button>}</div>}
      </section>}

      <section className={panel + " mt-6"}><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold">Recent group messages</h2><p className="text-xs text-slate-500">History and delivery decisions</p></div><button type="button" onClick={() => { setMode("compose"); setActiveMessageId(""); try { window.localStorage.removeItem(activeMessageKey); } catch { /* Ignore unavailable local storage. */ } setDidReturn(false); setCopyFallback(false); }} className={secondary}>New message</button></div>{history.length ? <div className="mt-4 space-y-2">{history.map((message) => <button type="button" key={message.id} onClick={() => openMessage(message)} className="w-full rounded-xl border border-slate-200 p-3 text-left transition hover:border-indigo-300 dark:border-slate-700"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">{message.type}</span><span className="text-xs text-slate-500">{message.sent} sent · {message.skipped} skipped · {message.reached.length} groups</span></div><p className="mt-1 line-clamp-2 text-sm font-semibold">{message.text}</p><p className="mt-1 text-[11px] text-slate-400">{new Date(message.created_at).toLocaleString()}</p></button>)}</div> : <p className="mt-4 rounded-xl border border-dashed p-7 text-center text-sm text-slate-500">No group messages yet. Create an announcement or prepare one from Attendance or Results.</p>}</section>
    </>}
    <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
  </div></main>;
}

"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Student = { id:string; name:string; enrolment_id:string; parent_name:string|null; parent_phone:string|null };
type QueueItem = { id:string; student_id:string; type:string; text:string; sent:boolean; created_at:string; test_id:string|null };
const panel="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900";
const button="inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40";
const secondary="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-700";
const field="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950";
const phone=(value:string|null)=>{const digits=(value||"").replace(/\D/g,"");return digits.length===10?"91"+digits:digits.length===12&&digits.startsWith("91")?digits:"";};
function buildWhatsAppLink(number:string,message:string){return "https://wa.me/"+number+"?text="+encodeURIComponent(message);}
export default function MessagesClient({initialType="",initialTestId=""}:{initialType?:string;initialTestId?:string}) {
 const supabase=useMemo(()=>createClient(),[]);
 const [items,setItems]=useState<QueueItem[]>([]);
 const [students,setStudents]=useState<Student[]>([]);
 const [selected,setSelected]=useState<string[]>([]);
 const [filter,setFilter]=useState(initialType||"all");
 const [search,setSearch]=useState("");
 const [customText,setCustomText]=useState("");
 const [customStudentIds,setCustomStudentIds]=useState<string[]>([]);
 const [step,setStep]=useState(0);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [loading,setLoading]=useState(true);
 const load=useCallback(async()=>{
  const {data:auth}=await supabase.auth.getUser();
  if(!auth.user){window.location.assign("/login");return;}
  const [{data:q,error:qe},{data:s,error:se}]=await Promise.all([
   supabase.from("message_queue").select("id,student_id,type,text,sent,created_at,test_id").eq("owner_id",auth.user.id).order("created_at",{ascending:false}),
   supabase.from("students").select("id,name,enrolment_id,parent_name,parent_phone").eq("owner_id",auth.user.id).order("name")
  ]);
  if(qe||se){setError(qe?.message||se?.message||"Could not load messages.");setLoading(false);return;}
  const queue=(q||[]) as QueueItem[];setItems(queue);setStudents((s||[]) as Student[]);
  const initial=queue.filter(x=>(initialType?x.type===initialType:true)&&(!initialTestId||x.test_id===initialTestId)&&!x.sent).map(x=>x.id);
  if(initial.length)setSelected(initial);
  setLoading(false);
 },[supabase,initialType,initialTestId]);
 useEffect(()=>{void load();},[load]);
 const filtered=items.filter(x=>(filter==="all"||x.type===filter)&&(!search.trim()||students.find(s=>s.id===x.student_id)?.name.toLowerCase().includes(search.trim().toLowerCase())||x.text.toLowerCase().includes(search.trim().toLowerCase())));
 const current=filtered.find(x=>x.id===selected[step]);
 const currentStudent=current&&students.find(s=>s.id===current.student_id);
 async function queueCustom(){
  if(!customText.trim()||!customStudentIds.length){setError("Choose recipients and write a message first.");return;}
  const {data:auth}=await supabase.auth.getUser();if(!auth.user)return;
  const rows=customStudentIds.map(student_id=>({owner_id:auth.user!.id,student_id,type:"custom",text:customText.trim(),sent:false,status:"queued"}));
  const {error:e}=await supabase.from("message_queue").insert(rows);
  if(e){setError(e.message);return;}
  setNotice("Custom messages added to the queue.");setCustomText("");setCustomStudentIds([]);await load();
 }
 async function startSending(){const ids=selected.filter(id=>filtered.some(x=>x.id===id&&!x.sent));if(!ids.length){setError("Select at least one unsent message.");return;}setSelected(ids);setStep(0);}
 function openCurrent(){if(!current||!currentStudent)return;const n=phone(currentStudent.parent_phone);if(!n){setError("Add a valid parent phone number for "+currentStudent.name+".");return;}window.open(buildWhatsAppLink(n,current.text),"_blank","noopener,noreferrer");}
 async function markSent(){
  if(!current)return;
  const {error:e}=await supabase.from("message_queue").update({text:current.text,sent:true,status:"sent",sent_at:new Date().toISOString()}).eq("id",current.id);
  if(e){setError(e.message);return;}
  const next=step+1;setItems(old=>old.map(x=>x.id===current.id?{...x,sent:true}:x));setStep(next);
  if(next>=selected.length){setNotice("Guided sending list completed.");setSelected([]);setStep(0);}
 }
 const types=Array.from(new Set(items.map(x=>x.type)));
 return <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-7"><div className="mx-auto max-w-5xl">
  <header><a href="/admin" className="text-sm font-semibold text-indigo-600">← Teacher workspace</a><p className="mt-5 text-xs font-extrabold uppercase tracking-[.18em] text-indigo-600">Central communication</p><h1 className="mt-1 text-3xl font-black">Message Center</h1><p className="mt-2 text-sm text-slate-500">Review, edit and send every WhatsApp message from here. Nothing is sent automatically.</p></header>
  {error&&<p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{notice&&<p role="status" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
  <section className={panel+" mt-6"}><h2 className="text-lg font-extrabold">Write custom message</h2><textarea rows={4} value={customText} onChange={e=>setCustomText(e.target.value)} placeholder="Write a message for parents…" className={field}/><div className="mt-3 flex items-center justify-between gap-2"><p className="text-xs text-slate-500">{customStudentIds.length} recipients selected</p><button type="button" onClick={()=>setCustomStudentIds(customStudentIds.length===students.length?[]:students.map(s=>s.id))} className={secondary}>Select all students</button></div><div className="mt-3 max-h-44 space-y-2 overflow-y-auto">{students.map(s=><label key={s.id} className="flex items-center gap-3 text-sm"><input type="checkbox" checked={customStudentIds.includes(s.id)} onChange={e=>setCustomStudentIds(old=>e.target.checked?[...old,s.id]:old.filter(id=>id!==s.id))}/><span>{s.name} <span className="text-xs text-slate-500">· {s.enrolment_id}</span></span></label>)}</div><button type="button" onClick={()=>void queueCustom()} className={button+" mt-4"}>Add custom messages to queue</button></section>
  <section className={panel+" mt-5"}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold">Message queue</h2><p className="text-xs text-slate-500">{filtered.length} messages shown · {selected.length} selected</p></div><button type="button" onClick={()=>setSelected(filtered.filter(x=>!x.sent).map(x=>x.id))} className={secondary}>Select all</button></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search student or message" className={field}/><select value={filter} onChange={e=>setFilter(e.target.value)} className={field}><option value="all">All message types</option>{types.map(t=><option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}</select></div>
  {loading?<p className="py-8 text-center text-sm text-slate-500">Loading messages…</p>:!filtered.length?<p className="mt-5 rounded-xl border border-dashed p-7 text-center text-sm text-slate-500">No messages in this view yet. Messages appear here after you create them from another section.</p>:<div className="mt-4 space-y-2">{filtered.map(x=>{const s=students.find(v=>v.id===x.student_id);return <article key={x.id} className="flex gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800"><input type="checkbox" disabled={x.sent} checked={selected.includes(x.id)} onChange={e=>setSelected(old=>e.target.checked?[...old,x.id]:old.filter(id=>id!==x.id))}/><div className="min-w-0 flex-1"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-bold">{s?.name||"Student"}</p><span className="text-xs font-semibold text-slate-500">{x.sent?"Sent":"Queued"}</span></div><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{x.text}</p><p className="mt-1 text-[11px] text-slate-400">{x.type.replaceAll("_"," ")}</p></div></article>})}</div>}
  <button type="button" onClick={()=>void startSending()} className={button+" mt-5"}>Start sending</button>
  </section>
  {current&&<section className={panel+" mt-5 border-indigo-200"}><div className="flex items-center justify-between"><h2 className="font-extrabold">Guided sending</h2><span className="text-sm font-bold">{Math.min(step+1,selected.length)} / {selected.length}</span></div><p className="mt-3 text-sm font-bold">{currentStudent?.name||"Student"}</p><textarea value={current.text} onChange={e=>setItems(old=>old.map(x=>x.id===current.id?{...x,text:e.target.value}:x))} className={field} rows={4}/><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={openCurrent} disabled={!phone(currentStudent?.parent_phone||null)} className={button}>Open WhatsApp</button><button type="button" onClick={()=>void (async()=>{const {error:e}=await supabase.from("message_queue").update({text:current.text}).eq("id",current.id);if(e)setError(e.message);else setNotice("Message updated.")})()} className={secondary}>Save edit</button><button type="button" onClick={()=>void markSent()} className={secondary}>Mark sent & next</button></div><p className="mt-2 text-xs text-slate-500">After you tap Send in WhatsApp, return here and mark the message sent.</p></section>}
  <footer className="mt-14 border-t border-slate-200 pt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
 </div></main>;
}

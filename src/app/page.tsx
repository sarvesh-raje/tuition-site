import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function Home() {
  let settings: any = null, batches: any[] = [];
  try {
    const supabase = await createClient();
    const [{ data: settingRows }, { data: batchRows }] = await Promise.all([
      supabase.from("settings").select("coaching_name,tagline,teacher_phone,address").limit(1),
      supabase.from("batches").select("id,class_level,name,days,start_time,end_time").eq("status","active").order("class_level")
    ]);
    settings = settingRows?.[0] ?? null; batches = batchRows ?? [];
  } catch { /* Public page remains useful while configuration is being completed. */ }
  const name = settings?.coaching_name || "My Maths Classes";
  const phone = (settings?.teacher_phone || "").replace(/[^0-9]/g, "");
  return <main className="min-h-screen px-5 py-8 sm:py-14">
    <div className="mx-auto max-w-3xl">
      <header className="flex items-center justify-between"><span className="font-semibold tracking-tight text-indigo-950">{name}</span><Link className="rounded-full border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-800" href="/login">Teacher login</Link></header>
      <section className="mt-16 rounded-[2rem] bg-gradient-to-br from-indigo-950 to-blue-800 px-7 py-12 text-white shadow-xl sm:px-12 sm:py-16">
        <p className="text-sm font-semibold uppercase tracking-[.2em] text-indigo-200">Learn with confidence</p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">{name}</h1>
        <p className="mt-4 max-w-xl text-lg leading-8 text-indigo-100">{settings?.tagline || "Clear concepts. Consistent practice. Stronger maths."}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {phone && <><a className="rounded-xl bg-white px-5 py-3 font-semibold text-indigo-950" href={`tel:${phone}`}>Call teacher</a><a className="rounded-xl border border-white/40 px-5 py-3 font-semibold text-white" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer">WhatsApp</a></>}
        </div>
        {settings?.address && <p className="mt-7 text-sm text-indigo-200">{settings.address}</p>}
      </section>
      <section className="mt-10">
        <div className="flex items-end justify-between"><div><p className="text-sm font-semibold text-indigo-600">CLASSES</p><h2 className="mt-1 text-2xl font-bold">Available batches</h2></div><span className="text-sm text-slate-500">{batches.length} active</span></div>
        {batches.length ? <div className="mt-5 grid gap-3 sm:grid-cols-2">{batches.map((b) => <article key={b.id} className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-indigo-600">Class {b.class_level}</p><h3 className="mt-1 text-lg font-bold">{b.name}</h3><p className="mt-2 text-sm text-slate-600">{(b.days || []).join(", ")}</p><p className="mt-1 text-sm text-slate-600">{b.start_time} – {b.end_time}</p></article>)}</div> : <div className="mt-5 rounded-2xl border border-dashed border-indigo-200 bg-white/70 p-8 text-center"><p className="font-semibold text-slate-700">Batch details will appear here</p><p className="mt-1 text-sm text-slate-500">Please contact the teacher for current class information.</p></div>}
      </section>
      <footer className="mt-16 border-t border-indigo-100 pt-5 text-center text-xs text-slate-500">Designed &amp; created by Sarvesh Raje</footer>
    </div>
  </main>;
}
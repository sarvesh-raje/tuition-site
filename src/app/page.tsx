import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";

export default async function Home() {
  let settings: any = null, batches: any[] = [];
  try {
    const supabase = await createClient();
    const [{ data: settingRows }, { data: batchRows }] = await Promise.all([
      supabase.from("settings").select("coaching_name,tagline,teacher_name,teacher_phone,address").limit(1),
      supabase.from("batches").select("id,class_level,name,days,start_time,end_time").eq("status", "active").order("class_level")
    ]);
    settings = settingRows?.[0] ?? null;
    batches = batchRows ?? [];
  } catch { /* Keep the public page usable while setup is in progress. */ }

  const name = settings?.coaching_name || "mv²";
  const teacher = settings?.teacher_name || "Mr. Vivekanand Suryawanshi";
  const phone = (settings?.teacher_phone || "").replace(/[^0-9]/g, "");
  const whatsappText = encodeURIComponent("Hello, I would like to know more about classes at mv².");
  return (
    <main className="min-h-screen overflow-hidden px-5 pb-8 pt-6 sm:px-8 sm:pt-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="mv² home">
            <span className="brand-mark">mv<sup>2</sup></span>
            <span className="leading-tight"><span className="block text-lg font-extrabold tracking-tight text-slate-950">{name}</span><span className="block text-[11px] font-medium tracking-[.16em] text-slate-500">MATHEMATICS</span></span>
          </Link>
          <Link className="rounded-full border border-slate-200 bg-white/80 px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700" href="/login">Teacher portal <span aria-hidden="true">↗</span></Link>
        </header>

        <section className="hero-panel relative mt-8 overflow-hidden rounded-[2rem] px-7 py-12 text-white shadow-2xl shadow-indigo-950/15 sm:mt-12 sm:px-14 sm:py-16">
          <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
          <div className="relative z-10 max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold tracking-wide text-indigo-100 backdrop-blur"><span className="h-2 w-2 rounded-full bg-emerald-300" /> BUILD STRONG FOUNDATIONS</span>
            <h1 className="mt-7 text-5xl font-black leading-[1.02] tracking-[-.055em] sm:text-7xl">Maths made<br/><span className="text-indigo-200">clear.</span> Confidence<br/>that lasts.</h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-indigo-100 sm:text-lg">{settings?.tagline || "Understand the concept. Trust your method. Solve with confidence."}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {phone ? <><a className="rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-indigo-950 shadow-lg transition hover:-translate-y-0.5" href={`tel:${phone}`}>Call the teacher <span aria-hidden="true">↗</span></a><a className="rounded-xl border border-white/30 bg-white/10 px-5 py-3.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20" href={`https://wa.me/${phone}?text=${whatsappText}`} target="_blank" rel="noreferrer">Chat on WhatsApp</a></> : <p className="text-sm text-indigo-200">Contact details will be available here soon.</p>}
            </div>
          </div>
          <div className="hero-equation" aria-hidden="true">x² + y² = ?</div>
          <div className="absolute bottom-0 right-0 h-1 w-full bg-gradient-to-r from-transparent via-indigo-300/70 to-cyan-200" />
        </section>

        <section className="mt-12 grid gap-8 sm:mt-16 sm:grid-cols-[.8fr_1.2fr] sm:items-start">
          <div>
            <p className="section-eyebrow">YOUR TEACHER</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950">Learn with guidance.</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Personal attention, clear explanations and practice that builds real understanding.</p>
            <div className="mt-6 flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <span className="teacher-avatar">VS</span><span><span className="block text-sm font-bold text-slate-900">{teacher}</span><span className="mt-0.5 block text-xs text-slate-500">Mathematics teacher</span></span>
            </div>
            {settings?.address && <p className="mt-4 text-sm text-slate-500">⌖ {settings.address}</p>}
          </div>
          <div>
            <div className="flex items-end justify-between gap-4"><div><p className="section-eyebrow">FIND YOUR CLASS</p><h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950">Available batches</h2></div><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700">{batches.length} active</span></div>
            {batches.length ? <div className="mt-5 grid gap-3 sm:grid-cols-2">{batches.map((b) => <article key={b.id} className="batch-card rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="inline-flex rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">CLASS {b.class_level}</span><h3 className="mt-3 text-lg font-bold text-slate-950">{b.name}</h3><p className="mt-2 text-sm text-slate-500">{(b.days || []).join(" · ")}</p><p className="mt-1 text-sm font-semibold text-slate-700">{b.start_time} – {b.end_time}</p></article>)}</div> : <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-7"><p className="font-semibold text-slate-800">New batches will be listed here.</p><p className="mt-1 text-sm text-slate-500">Get in touch with the teacher for current availability.</p></div>}
          </div>
        </section>
        <footer className="mt-16 border-t border-slate-200 pt-6 text-center text-xs font-medium tracking-wide text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
      </div>
    </main>
  );
}
import Link from "next/link";
import BrandLogo from "@/components/brand-logo";
import ThemeToggle from "@/components/theme-toggle";
import CopyButton from "@/components/copy-button";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";

export default async function Home() {
  let settings: any = null, batches: any[] = [];
  try {
    const supabase = await createClient();
    const [{ data: settingRows }, { data: batchRows }] = await Promise.all([
      supabase.from("settings").select("coaching_name,tagline,teacher_phone,address").limit(1),
      supabase.from("batches").select("id,class_level,name,days,start_time,end_time").eq("status", "active").order("class_level")
    ]);
    settings = settingRows?.[0] ?? null;
    batches = batchRows ?? [];
  } catch { /* Keep the public page usable while setup is in progress. */ }

  const name = settings?.coaching_name || "mv²";
  const phone = (settings?.teacher_phone || "").replace(/[^0-9]/g, "");
  const whatsappPhone = phone.length === 10 ? "91" + phone : phone;
  const classTones: Record<number, string> = { 6: "bg-[#e7f0ff] text-[#294a76]", 7: "bg-[#e3f3ee] text-[#20564c]", 8: "bg-[#fff0dc] text-[#80501d]", 9: "bg-[#f0eaff] text-[#57408a]", 10: "bg-[#e8edf2] text-[#33485e]" };
  const classCardTones: Record<number, string> = { 6: "border-[#d5e4f7] bg-[#f1f6ff] dark:border-[#29466c] dark:bg-[#16263d]", 7: "border-[#d4e9df] bg-[#eff8f4] dark:border-[#285347] dark:bg-[#142d29]", 8: "border-[#f0dfc6] bg-[#fff8ee] dark:border-[#634a2b] dark:bg-[#31271b]", 9: "border-[#e2d8f2] bg-[#f7f3fc] dark:border-[#4a3b65] dark:bg-[#28213b]", 10: "border-[#dbe3eb] bg-[#f3f6f8] dark:border-[#3b5063] dark:bg-[#1d2b38]" };
  return (
    <main className="min-h-screen overflow-hidden px-5 pb-8 pt-6 sm:px-8 sm:pt-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="mv² home">
            <BrandLogo name={name} />
          </Link>
          <div className="flex items-center gap-2"><ThemeToggle/><Link className="rounded-full border border-slate-200 bg-white/80 px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" href="/login">Teacher portal <span aria-hidden="true">↗</span></Link></div>
        </header>

        <section className="hero-panel relative mt-8 overflow-hidden rounded-[2rem] px-7 py-12 shadow-xl shadow-slate-900/5 sm:mt-12 sm:px-14 sm:py-16">
          <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
          <div className="relative z-10 max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white/85 px-3.5 py-2 text-xs font-semibold tracking-wide text-slate-700 backdrop-blur dark:border-slate-600 dark:bg-slate-900/80 dark:text-slate-200"><span className="h-2 w-2 rounded-full bg-emerald-500" /> BUILD STRONG FOUNDATIONS</span>
            <h1 className="mt-7 text-5xl font-black leading-[1.02] tracking-[-.055em] text-[#15233f] dark:text-white sm:text-7xl">Maths made<br/><span className="handwritten-accent text-[#3c668f] dark:text-[#9ac7bd]">clear.</span> Confidence<br/>that lasts.</h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-slate-600 dark:text-slate-200 sm:text-lg">{settings?.tagline || "Understand the concept. Trust your method. Solve with confidence."}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {phone ? <><a className="rounded-xl bg-[#1c355c] px-5 py-3.5 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5" href={`tel:${phone}`}>Call the teacher <span aria-hidden="true">↗</span></a><a className="rounded-xl border border-slate-300 bg-white/80 px-5 py-3.5 text-sm font-bold text-[#1c355c] shadow-sm transition hover:-translate-y-0.5 dark:border-slate-600 dark:bg-slate-900 dark:text-white" href={`https://api.whatsapp.com/send?phone=${whatsappPhone}`}>WhatsApp the teacher <span aria-hidden="true">↗</span></a></> : <p className="text-sm text-slate-600 dark:text-slate-300">Contact details will be available here soon.</p>}
            </div>
          </div>
          <div className="hero-equation" aria-hidden="true">x² + y² = ?</div><svg className="math-doodle right-8 top-10 h-28 w-28" viewBox="0 0 120 120" fill="none" aria-hidden="true"><path d="M18 92 58 18l42 74H18Z" stroke="currentColor" strokeWidth="2"/><circle cx="58" cy="62" r="18" stroke="currentColor" strokeWidth="2"/><path d="M58 18v44M18 92h82" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 5"/><path d="M58 62 A28 28 0 0 1 86 90" stroke="currentColor" strokeWidth="2"/><path d="M18 108h84M28 104v8M40 104v5M52 104v8M64 104v5M76 104v8M88 104v5" stroke="currentColor" strokeWidth="1.5"/></svg>
          <div className="absolute bottom-0 right-0 h-1 w-full bg-gradient-to-r from-transparent via-indigo-300/70 to-cyan-200" />
        </section>

        <section className="mt-12 grid gap-8 sm:mt-16 sm:grid-cols-[.8fr_1.2fr] sm:items-start">
          <div>
            <p className="section-eyebrow">LEARN WITH MV²</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">Learn with guidance.</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Personal attention, clear explanations and practice that builds real understanding.</p>
            <div className="mt-6 flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:bg-slate-900">
              <span className="teacher-avatar">MV²</span><span><span className="block text-sm font-bold text-slate-900 dark:text-white">Personal maths guidance</span><span className="mt-0.5 block text-xs text-slate-500">Clear concepts · Regular practice</span></span>
            </div>
            {settings?.address && <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">⌖ {settings.address}</p>}
            {phone && <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800"><span className="font-semibold text-slate-600 dark:text-slate-300">Payments go to {settings?.teacher_phone}</span><CopyButton value={settings?.teacher_phone || phone} label="Copy number"/></div>}
          </div>
          <div>
            <div className="flex items-end justify-between gap-4"><div><p className="section-eyebrow">FIND YOUR CLASS</p><h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950">Available batches</h2></div><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700">{batches.length} active</span></div>
            {batches.length ? <div className="mt-5 grid gap-3 sm:grid-cols-2">{batches.map((b) => <article key={b.id} className={"batch-card rounded-2xl border p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg " + (classCardTones[b.class_level] || classCardTones[6])}><span className={"inline-flex rounded-lg px-2.5 py-1 text-xs font-bold " + (classTones[b.class_level] || classTones[6])}>CLASS {b.class_level}</span><h3 className="mt-3 text-lg font-bold text-slate-950">{b.name}</h3><p className="mt-2 text-sm text-slate-500">{(b.days || []).join(" · ")}</p><p className="mt-1 text-sm font-semibold text-slate-700">{String(b.start_time).slice(0,5)} – {String(b.end_time).slice(0,5)}</p></article>)}</div> : <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-7"><p className="font-semibold text-slate-800">New batches will be listed here.</p><p className="mt-1 text-sm text-slate-500">Get in touch with the teacher for current availability.</p></div>}
          </div>
        </section>
        <footer className="mt-16 border-t border-slate-200 pt-6 text-center text-xs font-medium tracking-wide text-slate-400">Designed &amp; created by Sarvesh Raje</footer>
      </div>
    </main>
  );
}
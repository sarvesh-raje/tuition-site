"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import BrandLogo from "@/components/brand-logo";
import ThemeToggle from "@/components/theme-toggle";
export default function LoginPage() {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  const router=useRouter();
  async function submit(e:React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const supabase=createClient(); const {error}=await supabase.auth.signInWithPassword({email,password});
    setBusy(false); if(error){setError("Email or password is incorrect. Please try again.");return;} router.replace("/admin"); router.refresh();
  }
  return <main className="relative flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top_left,#dcebe8,transparent_55%),#f5f8fc] px-5 py-10 dark:bg-slate-950"><div className="absolute right-5 top-5"><ThemeToggle/></div>
    <form onSubmit={submit} className="w-full max-w-[430px] rounded-[2rem] border border-white bg-white/95 p-7 shadow-[0_24px_80px_-30px_rgba(35,31,100,.18)] dark:border-slate-800 dark:bg-slate-900 sm:p-10">
      <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#355b83] transition hover:text-[#1c355c] dark:text-[#9ac7bd]">← <span>Back to MV²</span></Link>
      <div className="mt-9 text-[#11132f] dark:text-white"><BrandLogo name="MV²" /></div>
      <p className="mt-9 text-[11px] font-extrabold uppercase tracking-[.2em] text-[#554bd4]">PRIVATE TEACHER PORTAL</p>
      <h1 className="mt-2 text-[2rem] font-extrabold leading-tight text-[#11132f] dark:text-white">Welcome back.</h1>
      <p className="mt-2 text-sm leading-6 text-[#626983] dark:text-slate-400">Sign in to manage batches, attendance and payment records.</p>
      <label className="mt-8 block text-[13px] font-bold text-[#292e49] dark:text-slate-200">Email address<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="mt-2.5 w-full rounded-xl border border-[#dfe3ef] bg-[#fafbff] px-4 py-3.5 text-[15px] text-[#171a35] dark:border-slate-700 dark:bg-slate-950 dark:text-white outline-none transition placeholder:text-[#a0a6ba] focus:border-[#7168ed] focus:bg-white focus:ring-4 focus:ring-[#7168ed]/10"/></label>
      <label className="mt-5 block text-[13px] font-bold text-[#292e49]">Password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" className="mt-2.5 w-full rounded-xl border border-[#dfe3ef] bg-[#fafbff] px-4 py-3.5 text-[15px] text-[#171a35] outline-none transition placeholder:text-[#a0a6ba] focus:border-[#7168ed] focus:bg-white focus:ring-4 focus:ring-[#7168ed]/10"/></label>
      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-100 bg-rose-50 p-3.5 text-sm font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
      <button disabled={busy} className="mt-7 w-full rounded-xl bg-[#1c355c] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-900/20 transition hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-60">{busy?"Signing in…":"Sign in to dashboard →"}</button>
      <p className="mt-7 text-center text-xs font-medium text-[#8b91a6] dark:text-slate-500">Designed &amp; created by Sarvesh Raje</p>
    </form>
  </main>;
}
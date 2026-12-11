"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
export default function LoginPage() {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  const router=useRouter();
  async function submit(e:React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const supabase=createClient(); const {error}=await supabase.auth.signInWithPassword({email,password});
    setBusy(false); if(error){setError("Email or password is incorrect. Please try again.");return;} router.replace("/admin"); router.refresh();
  }
  return <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top_left,#e7e7ff,transparent_55%),#f5f6fb] px-5 py-10">
    <form onSubmit={submit} className="w-full max-w-[430px] rounded-[2rem] border border-white bg-white/95 p-7 shadow-[0_24px_80px_-30px_rgba(35,31,100,.28)] sm:p-10">
      <a href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#4840bd] transition hover:text-[#211b78]">← <span>Back to mv²</span></a>
      <div className="mt-9 flex items-center gap-3"><span className="brand-mark">mv<sup>2</sup></span><div><p className="text-lg font-extrabold tracking-tight text-[#11132f]">mv²</p><p className="text-[10px] font-bold tracking-[.19em] text-[#727894]">MATHEMATICS</p></div></div>
      <p className="mt-9 text-[11px] font-extrabold uppercase tracking-[.2em] text-[#554bd4]">PRIVATE TEACHER PORTAL</p>
      <h1 className="mt-2 text-[2rem] font-extrabold leading-tight text-[#11132f]">Welcome back.</h1>
      <p className="mt-2 text-sm leading-6 text-[#626983]">Sign in to manage batches, attendance and fee records.</p>
      <label className="mt-8 block text-[13px] font-bold text-[#292e49]">Email address<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="mt-2.5 w-full rounded-xl border border-[#dfe3ef] bg-[#fafbff] px-4 py-3.5 text-[15px] text-[#171a35] outline-none transition placeholder:text-[#a0a6ba] focus:border-[#7168ed] focus:bg-white focus:ring-4 focus:ring-[#7168ed]/10"/></label>
      <label className="mt-5 block text-[13px] font-bold text-[#292e49]">Password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" className="mt-2.5 w-full rounded-xl border border-[#dfe3ef] bg-[#fafbff] px-4 py-3.5 text-[15px] text-[#171a35] outline-none transition placeholder:text-[#a0a6ba] focus:border-[#7168ed] focus:bg-white focus:ring-4 focus:ring-[#7168ed]/10"/></label>
      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-100 bg-rose-50 p-3.5 text-sm font-medium text-rose-700">{error}</p>}
      <button disabled={busy} className="mt-7 w-full rounded-xl bg-gradient-to-r from-[#3730a3] to-[#5b50e6] px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-900/20 transition hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-60">{busy?"Signing in…":"Sign in to dashboard →"}</button>
      <p className="mt-7 text-center text-xs font-medium text-[#8b91a6]">Designed &amp; created by Sarvesh Raje</p>
    </form>
  </main>;
}
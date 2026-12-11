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
  return <main className="flex min-h-screen items-center justify-center px-5 py-10"><form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-indigo-100 bg-white p-7 shadow-xl sm:p-9">
    <a href="/" className="text-sm font-semibold text-indigo-700">← Back to website</a><p className="mt-8 text-sm font-semibold uppercase tracking-widest text-indigo-600">Teacher access</p><h1 className="mt-2 text-3xl font-bold text-slate-900">Welcome back</h1><p className="mt-2 text-sm text-slate-500">Sign in to manage your coaching class.</p>
    <label className="mt-7 block text-sm font-semibold text-slate-700">Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500" /></label>
    <label className="mt-4 block text-sm font-semibold text-slate-700">Password<input required type="password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-indigo-500" /></label>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <button disabled={busy} className="mt-6 w-full rounded-xl bg-indigo-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{busy?"Signing in…":"Sign in"}</button>
    <p className="mt-6 text-center text-xs text-slate-400">Designed &amp; created by Sarvesh Raje</p>
  </form></main>;
}
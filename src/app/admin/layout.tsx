"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import BrandLogo from "@/components/brand-logo";
import ThemeToggle from "@/components/theme-toggle";

const items = [
  { href: "/admin", label: "Dashboard", icon: "M3 10.5 12 3l9 7.5M5.5 9v11h13V9M9 20v-6h6v6" },
  { href: "/admin/batches", label: "Batches", icon: "M4 5h16v14H4zM8 9h8M8 13h8M8 17h4" },
  { href: "/admin/attendance", label: "Attendance", icon: "M8 4h8M8 8h8M8 12h8M8 16h5M4 4h.01M4 8h.01M4 12h.01M4 16h.01" },
  { href: "/admin/tests", label: "Results", icon: "M4 19V5M4 19h16M8 15l3-4 3 2 5-7" },
  { href: "/admin/payments", label: "Payments", icon: "M3 7h18v12H3zM3 10h18M7 15h4" },
  { href: "/admin/messages", label: "Messages", icon: "M4 5h16v12H8l-4 4zM8 9h8M8 13h5" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [coachingName, setCoachingName] = useState("MV²");
  useEffect(() => { const supabase = createClient(); void supabase.from("settings").select("coaching_name").maybeSingle().then(({ data }) => { if (data?.coaching_name?.trim()) setCoachingName(data.coaching_name.trim()); }); }, []);
  return (
    <>
      <div className="mx-auto max-w-5xl px-4 pt-3"><BrandLogo name={coachingName}/></div>
      <div className="min-h-screen pb-24 sm:pb-28">{children}</div>
      <nav aria-label="Teacher navigation" className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200/90 bg-white/95 px-1 pt-2 shadow-[0_-10px_35px_-25px_rgba(15,23,42,.4)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95" style={{ paddingBottom: "max(env(safe-area-inset-bottom), .5rem)" }}>
        <div className="mx-auto grid max-w-3xl grid-cols-6 gap-1">
          {items.map((item) => {
            const active = item.href === "/admin" ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-bold transition active:scale-95 ${active ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300" : "text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-900"}`}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.icon}/></svg>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      <details className="fixed right-4 top-3 z-[60]">
        <summary className="cursor-pointer list-none rounded-full border border-slate-200 bg-white/95 px-3 py-2 text-xs font-bold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">Menu</summary>
        <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"><div className="flex items-center justify-between px-3 py-2"><span className="text-sm font-semibold">Appearance</span><ThemeToggle/></div>
          <Link href="/admin/settings" className="block rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">Settings</Link>
          <form action="/auth/signout" method="post"><button className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30">Sign out</button></form>
        </div>
      </details>
    </>
  );
}

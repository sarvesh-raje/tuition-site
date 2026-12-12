import type { Metadata, Viewport } from "next";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  let name = "MV²";
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from("settings").select("coaching_name").maybeSingle();
      if (data?.coaching_name?.trim()) name = data.coaching_name.trim();
    }
  } catch { /* Keep metadata available before setup. */ }
  return {
    title: { default: name + " | Mathematics", template: "%s | " + name },
    description: "Mathematics coaching and a private teacher workspace.",
    applicationName: name,
    manifest: "/manifest.webmanifest",
    icons: { icon: "/logo.png", shortcut: "/logo.png", apple: "/logo.png" }
  };
}

export const viewport: Viewport = { themeColor: "#17145b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><script dangerouslySetInnerHTML={{__html: "try{const s=localStorage.getItem('mv2-theme');if(s==='dark'||(!s&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch{}"}} />{children}<script dangerouslySetInnerHTML={{__html: "if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));"}} /></body></html>;
}

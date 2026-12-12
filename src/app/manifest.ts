import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  let name = "MV²";
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from("settings").select("coaching_name").maybeSingle();
      if (data?.coaching_name?.trim()) name = data.coaching_name.trim();
    }
  } catch { /* Use the clean brand fallback until the teacher signs in. */ }
  return {
    id: "/",
    name,
    short_name: name.slice(0, 12),
    description: "Mathematics coaching and a private teacher workspace.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8fc",
    theme_color: "#17145b",
    icons: [
      { src: "/icon-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any maskable" },
      { src: "/icon-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any maskable" }
    ]
  };
}

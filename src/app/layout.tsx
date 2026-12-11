import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "My Maths Classes",
  description: "Information and updates from your maths coaching class.",
  applicationName: "My Maths Classes",
  manifest: "/manifest.webmanifest"
};
export const viewport: Viewport = { themeColor: "#3730a3", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<script dangerouslySetInnerHTML={{__html: "if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));"}} /></body></html>;
}
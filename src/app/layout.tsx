import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "mv² | Mathematics", template: "%s | mv²" },
  description: "Mathematics coaching with Mr. Vivekanand Suryawanshi.",
  applicationName: "mv²",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.svg", shortcut: "/icon-192.svg", apple: "/icon-192.svg" }
};
export const viewport: Viewport = { themeColor: "#17145b", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<script dangerouslySetInnerHTML={{__html: "if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));"}} /></body></html>;
}
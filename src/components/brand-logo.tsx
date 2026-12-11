"use client";

import { useState } from "react";

export default function BrandLogo({ name, size = "normal" }: { name: string; size?: "normal" | "large" }) {
  const [failed, setFailed] = useState(false);
  const dimensions = size === "large" ? "h-16 w-16 rounded-2xl" : "h-12 w-12 rounded-2xl";
  return (
    <span className="inline-flex min-w-0 items-center gap-3">
      {!failed ? <img src="/logo.png" alt={name + " logo"} className={dimensions + " shrink-0 object-contain"} onError={() => setFailed(true)} /> : <span aria-hidden="true" className="brand-mark shrink-0">{name.slice(0, 2)}</span>}
      <span className="min-w-0 leading-tight"><span className="block truncate text-lg font-extrabold tracking-tight">{name}</span><span className="block text-[10px] font-bold tracking-[.19em] text-slate-500">MATHEMATICS</span></span>
    </span>
  );
}

"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import SpiritualChat from "@/components/spiritual-chat/SpiritualChat";
import { createClient } from "@/lib/supabase/client";

export default function AlphaLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;
    void createClient().auth.getUser().then(({ data, error }) => {
      if (active) setAuthenticated(!error && Boolean(data.user));
    }).catch(() => {
      if (active) setAuthenticated(false);
    });
    return () => { active = false; };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!authenticated || pathname === "/spiritual-chat" || pathname === "/resa" || pathname === "/auth" || pathname.startsWith("/auth/") || pathname === "/") return null;

  return (
    <div className="fixed bottom-5 right-4 z-[70] sm:bottom-7 sm:right-7">
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          id="zion-alpha-panel"
          aria-label="Conversa privada com ALPHA, guia espiritual do ZION"
          className="absolute bottom-[calc(100%+14px)] right-0 flex h-[min(760px,calc(100dvh_-_112px))] max-h-[min(760px,calc(100dvh_-_112px))] w-[min(440px,calc(100vw_-_24px))] flex-col overflow-hidden rounded-[26px] border border-[#c8a24a]/25 bg-[#090d16] shadow-[0_28px_100px_rgba(0,0,0,0.55)]"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0d1421] px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl border border-[#c8a24a]/30 bg-[#c8a24a]/10 text-[#e5b84b]" aria-hidden="true"><svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M16 25.5c-3.5-3-7.4-4.2-11-3.3V7.8c3.8-.9 7.6.2 11 3.1 3.4-2.9 7.2-4 11-3.1v14.4c-3.6-.9-7.5.3-11 3.3Z"/><path d="M16 10.9v14.6M8.5 12.2c1.8.1 3.5.7 5 1.8M23.5 12.2c-1.8.1-3.5.7-5 1.8"/></svg></span>
              <div>
                <p className="text-sm font-semibold text-white">ALPHA</p>
                <p className="text-[10px] text-slate-400">ZION · Guia espiritual com IA</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5b84b]" aria-label="Fechar conversa">Fechar</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <SpiritualChat theme="obsidian" />
          </div>
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="zion-alpha-panel"
        aria-label={open ? "Fechar ALPHA, guia espiritual" : "Abrir ALPHA, guia espiritual"}
        className="group flex items-center gap-2.5 rounded-full border border-[#e5b84b]/45 bg-[#111827] px-4 py-3 text-white shadow-[0_12px_40px_rgba(0,0,0,0.38)] transition hover:-translate-y-0.5 hover:border-[#e5b84b]/70 hover:bg-[#172238] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5b84b] focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#f1d58c] to-[#b88a39] text-[#17120a]" aria-hidden="true"><svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 25.5c-3.5-3-7.4-4.2-11-3.3V7.8c3.8-.9 7.6.2 11 3.1 3.4-2.9 7.2-4 11-3.1v14.4c-3.6-.9-7.5.3-11 3.3Z"/><path d="M16 10.9v14.6"/></svg></span>
        <span className="text-left"><span className="block text-xs font-bold tracking-wide">ALPHA</span><span className="block text-[9px] text-slate-400">Guia espiritual</span></span>
        <span className="ml-1 h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
      </button>
    </div>
  );
}

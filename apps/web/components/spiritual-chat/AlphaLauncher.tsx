"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import SpiritualChat from "@/components/spiritual-chat/SpiritualChat";
import { createClient } from "@/lib/supabase/client";

function AlphaMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="29" stroke="currentColor" strokeOpacity=".55" strokeWidth="1.25" />
      <path d="M32 7.5 35.1 15l7.8 1.1-5.7 5.4 1.4 7.8-6.6-3.8-6.7 3.8 1.4-7.8-5.7-5.4 7.8-1.1L32 7.5Z" fill="#f6d77f" stroke="#fff0bd" strokeWidth=".7" />
      <path d="M17.5 31.5c4.1-5.5 8.4-6.5 12.1-4.3l4.2 3.1 5.2-1.9 5.2 2.1-5.3 1.6-4.8 4.3c-3.8 3.4-9.3 3.3-13.8.4l-4.1-2.7 1.3-2.6Z" fill="#f4f6fb" stroke="#dbe7f7" strokeWidth="1" />
      <path d="m39.4 29.2 5.7-2.8-2.1 4.5-3.6-1.7ZM21.5 28.6c-1.5-3.8-1.1-6.3.9-8.1 3.8 2.1 6.1 4.5 7.1 7.4" fill="#f4f6fb" stroke="#dbe7f7" strokeWidth="1" strokeLinejoin="round" />
      <path d="m44.8 26.4 4.3-3.2m-2.1 4.1 4.6-1.2m-5.5-1.1 1.3-4.1" stroke="#a7c96a" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M9.5 45.5c7.5-2.4 15.2-.7 22.5 5.1 7.3-5.8 15-7.5 22.5-5.1v9.1c-7.7-2.3-15.2-.4-22.5 5.1-7.3-5.5-14.8-7.4-22.5-5.1v-9.1Z" fill="#c9973e" fillOpacity=".24" stroke="#e8c66e" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M32 50.6v9.1M14.5 48.9c4.2.1 8.4 1.2 12.3 3.3m22.7-3.3c-4.2.1-8.4 1.2-12.3 3.3" stroke="#f5d98d" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

export default function AlphaLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const dragRef = useRef<{ pointerX: number; pointerY: number; left: number; top: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);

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

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("zion-alpha-launcher-position");
      if (saved) {
        const parsed = JSON.parse(saved) as { left?: number; top?: number };
        if (typeof parsed.left === "number" && typeof parsed.top === "number") {
          setPosition({
            left: Math.max(8, Math.min(parsed.left, window.innerWidth - 84)),
            top: Math.max(8, Math.min(parsed.top, window.innerHeight - 84)),
          });
        }
      }
    } catch {
      // Ignore unavailable or invalid local position data.
    }
  }, []);

  function onDragStart(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    const rect = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      left: rect.left,
      top: rect.top,
      moved: false,
    };
    suppressClickRef.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onDragMove(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.pointerX;
    const dy = event.clientY - drag.pointerY;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
    if (!drag.moved) return;
    const left = Math.max(8, Math.min(drag.left + dx, window.innerWidth - 84));
    const top = Math.max(8, Math.min(drag.top + dy, window.innerHeight - 84));
    drag.left = left;
    drag.top = top;
    setPosition({ left, top });
  }

  function onDragEnd() {
    const drag = dragRef.current;
    if (!drag) return;
    suppressClickRef.current = drag.moved;
    dragRef.current = null;
    if (drag.moved) {
      try {
        window.localStorage.setItem("zion-alpha-launcher-position", JSON.stringify({ left: drag.left, top: drag.top }));
      } catch {
        // Position remains usable for this session if storage is unavailable.
      }
    }
  }

  if (!authenticated || pathname === "/spiritual-chat" || pathname === "/auth" || pathname.startsWith("/auth/") || pathname === "/" || pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  return (
    <div
      className="fixed z-[70]"
      style={position ? { left: position.left, top: position.top } : { bottom: "5.25rem", right: "1rem" }}
    >
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          id="zion-alpha-panel"
          aria-label="Conversa privada com ALPHA, guia espiritual do ZION"
          className={`absolute ${position && position.top < 420 ? "top-[calc(100%+14px)]" : "bottom-[calc(100%+14px)]"} ${position && position.left < 460 ? "left-0" : "right-0"} flex h-[min(760px,calc(100dvh_-_112px))] max-h-[min(760px,calc(100dvh_-_112px))] w-[min(440px,calc(100vw_-_24px))] flex-col overflow-hidden rounded-[26px] border border-white/20 bg-slate-950/65 shadow-[0_28px_100px_rgba(0,0,0,0.38)] backdrop-blur-2xl`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-full border border-[#e5b84b]/40 bg-white/[0.08] text-[#e5b84b] shadow-[0_0_24px_rgba(229,184,75,0.14)]"><AlphaMark className="h-9 w-9" /></span>
              <div>
                <p className="text-sm font-semibold text-white">ALPHA</p>
                <p className="text-[10px] text-slate-300">ZION · Guia espiritual com IA</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-slate-200 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5b84b]" aria-label="Fechar conversa">Fechar</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <SpiritualChat theme="obsidian" />
          </div>
        </section>
      )}
      <button
        type="button"
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          setOpen((value) => !value);
        }}
        aria-expanded={open}
        aria-controls="zion-alpha-panel"
        aria-label={open ? "Fechar ALPHA, guia espiritual" : "Abrir ALPHA, guia espiritual. Arraste para mover."}
        title="Arraste para mover ALPHA"
        className="group flex touch-none select-none items-center gap-2.5 rounded-full border border-white/25 bg-slate-900/45 px-3 py-2.5 text-white shadow-[0_10px_35px_rgba(0,0,0,0.22)] backdrop-blur-2xl transition hover:border-[#e5b84b]/60 hover:bg-slate-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e5b84b] focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 cursor-grab active:cursor-grabbing"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full border border-[#e5b84b]/35 bg-white/[0.08] text-[#e5b84b] shadow-[0_0_18px_rgba(229,184,75,0.12)]"><AlphaMark className="h-8 w-8" /></span>
        <span className="text-left"><span className="block text-xs font-bold tracking-wide">ALPHA</span><span className="block text-[9px] text-slate-300">Guia espiritual</span></span>
        <span className="ml-1 h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
      </button>
    </div>
  );
}

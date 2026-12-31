"use client";

import { useEffect, useState } from "react";
import SpiritualChat from "@/components/spiritual-chat/SpiritualChat";

type ChatTheme = "obsidian" | "minimal";

const navigation = [
  { label: "Início", href: "/resa", icon: "⌂" },
  { label: "ELIOR · Guia espiritual", href: "/spiritual-chat", icon: "✧", active: true },
  { label: "Bíblia", href: "/bible-engine", icon: "▤" },
  { label: "Escola Sabatina", href: "/sabbath-school", icon: "◫" },
  { label: "Conhecimento bíblico", href: "/adventist-canon", icon: "♫" },
  { label: "Crescimento espiritual", href: "/spiritual-growth", icon: "✧" },
  { label: "Comunidade", href: "/community", icon: "◎" },
];

export default function SpiritualChatPage() {
  const [theme, setTheme] = useState<ChatTheme>("obsidian");

  useEffect(() => {
    const saved = window.localStorage.getItem("zion-spiritual-chat-theme");
    if (saved === "minimal" || saved === "obsidian") setTheme(saved);
  }, []);

  function changeTheme(next: ChatTheme) {
    setTheme(next);
    window.localStorage.setItem("zion-spiritual-chat-theme", next);
  }

  const obsidian = theme === "obsidian";

  return (
    <main data-chat-theme={theme} className={"min-h-screen transition-colors duration-300 " + (obsidian ? "bg-[#09090b] text-white" : "bg-[#f4f6fb] text-[#172033]")}>
      <div className="mx-auto flex min-h-screen w-full max-w-[1800px]">
        <aside className={"hidden w-[244px] shrink-0 flex-col border-r px-5 py-7 lg:flex " + (obsidian ? "border-white/[0.08] bg-[#0d0d10]" : "border-slate-200 bg-white")}>
          <a href="/resa" className="mb-10 flex items-center gap-3 px-2" aria-label="ZION OS início">
            <span className={"grid h-10 w-10 place-items-center rounded-xl border text-xl " + (obsidian ? "border-[#c8a24a]/40 bg-[#c8a24a]/10 text-[#e5b84b]" : "border-blue-200 bg-blue-50 text-blue-700")}>✦</span>
            <span className="text-lg font-bold tracking-wide">ZION OS</span>
          </a>
          <p className={"mb-3 px-3 text-[10px] font-bold uppercase tracking-[.2em] " + (obsidian ? "text-[#c8a24a]" : "text-slate-400")}>Espaço espiritual</p>
          <nav className="space-y-1" aria-label="Navegação espiritual">
            {navigation.map((item) => (
              <a key={item.label} href={item.href} aria-current={item.active ? "page" : undefined} className={"flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition " + (item.active ? obsidian ? "border border-[#c8a24a]/25 bg-[#c8a24a]/[0.12] font-semibold text-[#f0d28a]" : "bg-blue-50 font-semibold text-blue-800" : obsidian ? "text-slate-400 hover:bg-white/[0.05] hover:text-white" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950")}>
                <span className="w-5 text-center text-base" aria-hidden="true">{item.icon}</span>{item.label}
              </a>
            ))}
          </nav>
          <div className="mt-auto rounded-2xl border border-[#c8a24a]/20 bg-gradient-to-br from-[#c8a24a]/[0.12] to-transparent p-4">
            <p className={"text-sm font-semibold " + (obsidian ? "text-[#f0d28a]" : "text-[#73551c]")}>Crescendo na fé</p>
            <p className={"mt-1 text-xs leading-5 " + (obsidian ? "text-slate-400" : "text-slate-500")}>Juntos na missão, guiados pela Palavra.</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className={"sticky top-0 z-20 flex min-h-[72px] items-center justify-between gap-3 border-b px-4 sm:px-7 " + (obsidian ? "border-white/[0.08] bg-[#09090b]/90 backdrop-blur-xl" : "border-slate-200 bg-white/90 backdrop-blur-xl")}>
            <div className="min-w-0">
              <p className={"text-[10px] font-semibold uppercase tracking-[.2em] " + (obsidian ? "text-[#c8a24a]" : "text-blue-700")}>ZION · RESA</p>
              <h1 className="truncate text-base font-semibold sm:text-lg">ELIOR · Guia espiritual</h1>
            </div>
            <div className={"flex items-center gap-1 rounded-full border p-1 " + (obsidian ? "border-white/10 bg-white/[0.04]" : "border-slate-200 bg-slate-100") } role="group" aria-label="Aparência do ELIOR">
              <button type="button" onClick={() => changeTheme("minimal")} aria-pressed={!obsidian} title="Tema minimalista" className={"rounded-full px-3 py-2 text-xs font-semibold transition " + (!obsidian ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-white")}>A <span className="hidden sm:inline">Minimalista</span></button>
              <button type="button" onClick={() => changeTheme("obsidian")} aria-pressed={obsidian} title="Tema obsidiana premium" className={"rounded-full px-3 py-2 text-xs font-semibold transition " + (obsidian ? "bg-[#c8a24a] text-[#17130a] shadow-sm" : "text-slate-500 hover:text-slate-900")}>B <span className="hidden sm:inline">Obsidiana</span></button>
            </div>
          </header>

          <div className="mx-auto max-w-[1500px] px-3 py-5 sm:px-6 sm:py-7 lg:px-8">
            <div className="mb-5 flex items-center justify-between gap-3 lg:hidden">
              <span className={"text-xs " + (obsidian ? "text-slate-500" : "text-slate-500")}>ZION OS · ELIOR, guia espiritual</span>
              <a href="/resa" className={"text-xs font-medium " + (obsidian ? "text-[#e5b84b]" : "text-blue-700")}>Voltar ao início</a>
            </div>
            <SpiritualChat theme={theme} />
          </div>
        </div>
      </div>
    </main>
  );
}

"use client";

import { getTheme, type ZionTheme } from "./ThemeEngine";

interface GlassPanelProps {
  children: React.ReactNode;
  theme?: ZionTheme;
  className?: string;
}

export default function GlassPanel({ children, theme = "core", className = "" }: GlassPanelProps) {
  const themeConfig = getTheme(theme);

  return (
    <section
      className={`relative isolate overflow-hidden rounded-[24px] border border-[#D6B66B]/15 bg-[linear-gradient(145deg,rgba(25,30,40,.96),rgba(12,15,22,.98))] shadow-[0_18px_48px_rgba(0,0,0,.28)] transition-[border-color,box-shadow] duration-300 hover:border-[#D6B66B]/30 hover:shadow-[0_24px_65px_rgba(0,0,0,.38)] ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 h-px opacity-80"
        style={{ background: `linear-gradient(90deg, transparent, ${themeConfig.secondary}, transparent)` }}
      />
      <div className="relative z-10">{children}</div>
    </section>
  );
}

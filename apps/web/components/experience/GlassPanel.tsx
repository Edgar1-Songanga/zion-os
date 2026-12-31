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
      className={`relative isolate overflow-hidden rounded-[22px] border border-slate-200/80 bg-white/95 shadow-[0_12px_34px_rgba(9,27,47,0.07)] backdrop-blur-xl transition-[border-color,box-shadow] duration-200 hover:border-slate-300 hover:shadow-[0_18px_44px_rgba(9,27,47,0.10)] ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-80"
        style={{ background: `linear-gradient(90deg, transparent, ${themeConfig.secondary}, transparent)` }}
      />
      <div className="relative z-10">{children}</div>
    </section>
  );
}

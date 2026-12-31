"use client";

import Link from "next/link";
import ResaIcon from "./core/ResaIcon";
import { useTranslation } from "@/components/i18n";

export default function ResaHero() {
  const { t } = useTranslation();

  return (
    <section
      className="group relative isolate overflow-hidden rounded-[28px] border border-[var(--zion-border)] bg-[linear-gradient(125deg,#111722_0%,#151c28_58%,#10151e_100%)] px-5 py-6 text-[var(--zion-text)] shadow-[var(--zion-shadow)] sm:px-8 sm:py-8 lg:px-10 lg:py-9"
      aria-labelledby="resa-hero-title"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_0%,rgba(120,148,181,.12),transparent_36%),radial-gradient(ellipse_at_0%_100%,rgba(214,182,107,.07),transparent_42%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[var(--zion-border-strong)] to-transparent" />

      <div className="min-w-0">
        <p className="zion-eyebrow">{t("resaNetwork")}</p>
        <div className="mt-4">
          <p className="text-xs font-medium uppercase tracking-[0.22em] text-[var(--zion-muted)]">{t("resaSocialExperience")}</p>
          <h1 id="resa-hero-title" className="mt-1 text-4xl font-semibold tracking-[-0.055em] text-[var(--zion-text)] sm:text-5xl">RESA</h1>
        </div>
        <p className="mt-4 max-w-2xl text-[15px] leading-7 text-[var(--zion-muted)] sm:text-base">
          {t("resaDescription")}
        </p>

        <div className="mt-7 flex flex-wrap gap-2.5">
          <Link href="/resa/explore" className="zion-button-primary">
            <ResaIcon name="search" size={15} /> {t("explore")}
          </Link>
          <Link href="/resa/communities" className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--zion-border-strong)] bg-white/[0.035] px-4 py-2.5 text-sm font-semibold text-[var(--zion-text)] transition hover:bg-white/[0.07] hover:text-[var(--zion-warm)]">
            <ResaIcon name="users" size={15} /> {t("communitiesAction")}
          </Link>
          <Link href="/resa/live" className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-transparent px-4 py-2.5 text-sm font-semibold text-[var(--zion-muted)] transition hover:border-[var(--zion-border)] hover:text-[var(--zion-text)]">
            <ResaIcon name="live" size={15} /> {t("live")}
          </Link>
        </div>
      </div>
    </section>
  );
}

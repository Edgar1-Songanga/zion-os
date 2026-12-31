"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { resaRequest } from "@/lib/resa/api";
import ResaIcon from "./core/ResaIcon";
import { useTranslation } from "@/components/i18n";

type DiscoveryItem = {
  id: string;
  title?: string | null;
  body?: string | null;
  type?: string | null;
  created_at?: string;
};

export default function CommunityCard() {
  const { t } = useTranslation();
  const [items, setItems] = useState<DiscoveryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void resaRequest<DiscoveryItem[]>("/v1/resa/explore?limit=3")
      .then((data) => { if (active) setItems(data.slice(0, 3)); })
      .catch(() => { if (active) setItems([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <section className="zion-card min-w-0 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="zion-eyebrow">{t("discover")}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-[var(--zion-text)]">{t("networkActivity")}</h2>
        </div>
        <Link
          href="/resa/explore"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--zion-border)] bg-white/[0.035] text-[var(--zion-muted)] transition hover:border-[var(--zion-border-strong)] hover:text-[var(--zion-gold)]"
          aria-label={t("exploreResa")}
        >
          <ResaIcon name="search" size={17} />
        </Link>
      </div>

      <div className="mt-5 space-y-2">
        {loading && [1, 2, 3].map((item) => (
          <div key={item} className="animate-pulse rounded-xl border border-[var(--zion-border)] p-3">
            <div className="h-3 w-2/3 rounded bg-white/10" />
            <div className="mt-3 h-3 w-full rounded bg-white/[0.06]" />
          </div>
        ))}

        {!loading && items.map((item) => (
          <Link
            key={item.id}
            href="/resa/explore"
            className="group block rounded-xl border border-transparent p-3 transition hover:border-[var(--zion-border)] hover:bg-white/[0.025]"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--zion-border)] bg-white/[0.035] text-[var(--zion-gold)] transition group-hover:border-[var(--zion-border-strong)]">
                <ResaIcon name={item.type === "story" ? "story" : "message"} size={17} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--zion-text)]">{item.title || t("networkPost")}</p>
                {item.body && <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--zion-muted)]">{item.body}</p>}
              </div>
            </div>
          </Link>
        ))}

        {!loading && items.length === 0 && (
          <div className="rounded-xl border border-dashed border-[var(--zion-border)] p-4 text-sm text-[var(--zion-muted)]">
            {t("emptyDiscovery")}
          </div>
        )}
      </div>
    </section>
  );
}

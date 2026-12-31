"use client";

import { useCallback, useEffect, useState } from "react";
import { resaRequest } from "@/lib/resa/api";

type ActivityEvent = {
  event_name: string;
  occurred_at: string;
};

type ActivityResponse = {
  total: number;
  by_event: Record<string, number>;
  events: ActivityEvent[];
};

const dateFormatter = new Intl.DateTimeFormat("pt-AO", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatEventName(value: string) {
  return value
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase("pt-AO"));
}

function formatOccurredAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Data indisponível" : dateFormatter.format(date);
}

export default function ActivityPanel() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const result = await resaRequest<ActivityResponse>("/v1/platform/analytics/summary?limit=8");
      setEvents(Array.isArray(result.events) ? result.events.slice(0, 8) : []);
    } catch {
      setError(true);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  return (
    <section className="zion-card p-6 sm:p-7" aria-labelledby="account-activity-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="account-activity-title" className="text-xl font-semibold tracking-tight text-[var(--zion-text)]">
            Actividade da conta
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-[var(--zion-muted)]">
            Eventos recentes registados na utilização da sua conta ZION.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--zion-border)] bg-white/[0.035] px-2.5 py-1 text-[10px] font-medium text-[var(--zion-muted)]">
          Registo real
        </span>
      </div>

      {loading ? (
        <div className="mt-6 space-y-3" aria-label="A carregar actividade" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex items-center gap-3 rounded-xl border border-[var(--zion-border)] bg-white/[0.02] px-4 py-3">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--zion-gold)]/60" />
              <span className="h-3 flex-1 animate-pulse rounded bg-white/10" />
              <span className="h-3 w-24 animate-pulse rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] px-5 py-6" role="alert">
          <p className="text-sm font-semibold text-[var(--zion-text)]">Não foi possível carregar a actividade.</p>
          <p className="mt-1 text-xs leading-5 text-[var(--zion-muted)]">Verifique a ligação e tente novamente. Os dados não foram substituídos por exemplos.</p>
          <button type="button" onClick={() => void loadActivity()} className="mt-4 rounded-xl border border-[var(--zion-border-strong)] px-3.5 py-2 text-xs font-semibold text-[var(--zion-text)] transition hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--zion-gold)]">
            Tentar novamente
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--zion-border-strong)] bg-white/[0.025] px-5 py-8 text-center">
          <p className="text-sm font-semibold text-[var(--zion-text)]">Ainda não existem eventos registados.</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-[var(--zion-muted)]">
            Quando a sua conta gerar eventos de utilização, estes serão apresentados aqui.
          </p>
        </div>
      ) : (
        <ol className="mt-6 divide-y divide-white/[0.06]">
          {events.map((event, index) => (
            <li key={event.event_name + event.occurred_at + index} className="flex min-w-0 items-start gap-3 py-3 first:pt-0 last:pb-0">
              <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--zion-gold)] shadow-[0_0_12px_rgba(214,182,107,.25)]" />
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-[var(--zion-text)]">{formatEventName(event.event_name)}</p>
                <time dateTime={event.occurred_at} className="mt-1 block text-xs text-[var(--zion-muted)]">
                  {formatOccurredAt(event.occurred_at)}
                </time>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

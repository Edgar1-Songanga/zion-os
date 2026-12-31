"use client";

export default function ActivityPanel() {
  return (
    <section className="zion-card p-6 sm:p-7" aria-labelledby="ecosystem-activity-title">
      <div>
        <h2 id="ecosystem-activity-title" className="text-xl font-semibold tracking-tight text-[var(--zion-text)]">
          Ecosystem Activity
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-[var(--zion-muted)]">
          Actividade recente da rede global ZION.
        </p>
      </div>

      <div className="mt-6 rounded-2xl border border-dashed border-[var(--zion-border-strong)] bg-white/[0.025] px-5 py-8 text-center">
        <p className="text-sm font-semibold text-[var(--zion-text)]">Ainda sem actividade disponível</p>
        <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-[var(--zion-muted)]">
          Os eventos serão apresentados quando a fonte de actividade estiver ligada. Não são exibidos exemplos ou métricas simuladas.
        </p>
      </div>
    </section>
  );
}

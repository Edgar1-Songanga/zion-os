import { LocalizedText } from "@/components/i18n/LocalizedText";
type MetricSet = {
  total_users: number | null;
  new_users_30d: number | null;
  active_organizations: number | null;
  active_memberships: number | null;
  usage_events_30d: number | null;
  pending_verifications: number | null;
};

type Overview = {
  generated_at: string;
  source: string;
  metrics: MetricSet;
  registrations_by_day: Array<{ date: string; count: number }>;
  recent_registrations: Array<{ id: string; display_name: string; created_at: string }>;
  recent_activity: Array<{
    id: string;
    actor_user_id: string | null;
    actor_display_name?: string | null;
    action: string;
    resource_type: string | null;
    created_at: string;
  }>;
  telemetry: { online_presence: string; subscriptions: string; note: string };
  unavailable_sections: string[];
};

function number(value?: number | null) {
  return new Intl.NumberFormat("pt-AO").format(value ?? 0);
}

function metricValue(value: number | null | undefined) {
  return value === null || value === undefined ? '—' : number(value);
}

function date(value: string) {
  return new Intl.DateTimeFormat("pt-AO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function shortId(value: string) {
  return value.slice(0, 8) + "…" + value.slice(-4);
}

function MetricCard({ label, value, note, accent }: { label: string; value: string; note: string; accent?: boolean }) {
  return (
    <article className="zion-theme-card rounded-2xl border border-white/10 bg-white/[0.045] p-5 shadow-[0_18px_50px_rgba(0,0,0,.18)] backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-slate-400">{label}</p>
        <span className={"h-2 w-2 rounded-full " + (accent ? "bg-amber-300 shadow-[0_0_14px_rgba(252,211,77,.8)]" : "bg-sky-400")} />
      </div>
      <p className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{note}</p>
    </article>
  );
}

function RegistrationChart({ data, dataUnavailable }: { data: Overview["registrations_by_day"]; dataUnavailable: boolean }) {
  const max = Math.max(1, ...data.map((item) => item.count));
  const points = data.map((item, index) => {
    const x = data.length < 2 ? 0 : (index / (data.length - 1)) * 640;
    const y = 148 - (item.count / max) * 118;
    return [x, y] as const;
  });
  const line = points.map((point, index) => (index === 0 ? "M" : "L") + point[0] + " " + point[1]).join(" ");
  const area = line + " L640 160 L0 160 Z";
  return (
    <section className="zion-theme-card rounded-2xl border border-white/10 bg-white/[0.045] p-5 backdrop-blur-xl sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-slate-400"><LocalizedText text="Crescimento da plataforma" contentType="ui" /></p>
          <h2 className="mt-2 text-lg font-semibold text-white"><LocalizedText text="Novos registos · últimos 14 dias" contentType="ui" /></h2>
        </div>
        <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200"><LocalizedText text="Dados reais" contentType="ui" /></span>
      </div>
      {data.length ? (
        <div className="mt-6">
          <svg viewBox="0 0 640 170" role="img" aria-label="Gráfico de novos registos nos últimos 14 dias" className="h-48 w-full overflow-visible">
            {[30, 70, 110, 150].map((y) => <line key={y} x1="0" x2="640" y1={y} y2={y} stroke="rgba(148,163,184,.14)" strokeDasharray="4 7" />)}
            <path d={area} fill="url(#registration-fill)" />
            <path d={line} fill="none" stroke="#E8C66A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            {points.map((point, index) => <circle key={data[index].date} cx={point[0]} cy={point[1]} r="4" fill="#F8DE91" stroke="#172033" strokeWidth="2" />)}
            <defs><linearGradient id="registration-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#D9B65E" stopOpacity=".28" /><stop offset="100%" stopColor="#D9B65E" stopOpacity="0" /></linearGradient></defs>
          </svg>
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>{new Intl.DateTimeFormat("pt-AO", { day: "2-digit", month: "short" }).format(new Date(data[0].date))}</span>
            <span>{new Intl.DateTimeFormat("pt-AO", { day: "2-digit", month: "short" }).format(new Date(data[data.length - 1].date))}</span>
          </div>
        </div>
       ) : <p className="mt-8 rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-500">{/* distinguish unavailable from a genuine empty period */}{dataUnavailable ? "Não foi possível carregar a série de registos." : <LocalizedText text="Ainda não existem registos suficientes para apresentar a evolução." contentType="ui" />}</p>}
    </section>
  );
}

export default function PlatformControlCentre({ overview, error }: { overview: Overview | null; error: string | null }) {
  const metrics = overview?.metrics;
  return (
    <main className="zion-theme-content min-h-full min-w-0 overflow-x-hidden bg-[#080D18] px-3 py-4 text-white sm:px-7 sm:py-6 lg:px-9">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <header className="zion-theme-hero relative min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_85%_0%,rgba(203,169,91,.22),transparent_32%),linear-gradient(120deg,#111C30,#0A1020_62%,#151A26)] p-5 shadow-[0_28px_80px_rgba(0,0,0,.28)] sm:rounded-[28px] sm:p-9">
          <div className="absolute -right-16 -top-28 h-80 w-80 rounded-full border border-amber-200/10" />
          <div className="absolute -right-4 -top-16 h-56 w-56 rounded-full border border-amber-200/15" />
          <div className="relative flex min-w-0 flex-col items-start justify-between gap-4 lg:flex-row lg:items-end lg:gap-6">
            <div className="max-w-3xl">
              <p className="text-[10px] font-bold uppercase tracking-[.28em] text-amber-200">ZION OS · PLATFORM OPERATIONS</p>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:mt-4 sm:text-5xl">Control Centre</h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base"><LocalizedText text="Centro de comando da plataforma. Acompanhe utilizadores, instituições, actividade e operações administrativas num único espaço." contentType="ui" /></p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Super Admin</span>
              <a href="/admin/permissions" className="rounded-xl border border-amber-200/25 bg-amber-200/10 px-4 py-2.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-200/15">Funções e permissões</a>
              <a href="/admin" className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10">Actualizar dados ↻</a>
            </div>
          </div>
          <div className="relative mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-4 text-[10px] uppercase tracking-[.14em] text-slate-500">
            <span><LocalizedText text="Ambiente de controlo global" contentType="ui" /></span>
            <span>{overview?.source === "live_database" ? <LocalizedText text="Ligado à base de dados" contentType="ui" /> : overview?.source === "partial_database" ? "Ligação parcial à base de dados" : <LocalizedText text="Ligação de dados indisponível" contentType="ui" />}</span>
            {overview?.generated_at ? <span><LocalizedText text="Actualizado" contentType="ui" /> {date(overview.generated_at)}</span> : null}
          </div>
        </header>

        {error ? <div role="alert" className="rounded-2xl border border-amber-300/20 bg-amber-300/[.07] p-4 text-sm leading-6 text-amber-100">{error}</div> : null}

        {overview?.unavailable_sections.length ? <div role="status" className="rounded-xl border border-amber-300/25 bg-amber-300/[.07] px-4 py-3 text-sm leading-6 text-amber-100">Algumas fontes de dados não responderam. Os indicadores afectados aparecem como indisponíveis, nunca como zero. A falha foi registada nos logs técnicos do backend.</div> : null}

        <section className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard label="Perfis registados" value={metricValue(metrics?.total_users)} note={metrics?.new_users_30d != null ? "+" + number(metrics.new_users_30d) + " novos perfis nos últimos 30 dias" : "Dados de crescimento indisponíveis"} accent />
          <MetricCard label="Instituições activas" value={metricValue(metrics?.active_organizations)} note={metrics?.active_organizations == null ? "Consulta indisponível" : "Organizações não arquivadas"} />
          <MetricCard label="Membros institucionais" value={metricValue(metrics?.active_memberships)} note={metrics?.active_memberships == null ? "Consulta indisponível" : "Adesões com estado activo"} />
          <MetricCard label="Eventos de utilização" value={metricValue(metrics?.usage_events_30d)} note={metrics?.usage_events_30d == null ? "Consulta indisponível" : "Eventos registados nos últimos 30 dias"} />
          <MetricCard label="Verificações pendentes" value={metricValue(metrics?.pending_verifications)} note={metrics?.pending_verifications == null ? "Consulta indisponível" : "Pedidos à espera de revisão"} accent />
          <MetricCard label="Presença em tempo real" value="Não instrumentada" note="Não apresentar utilizadores online sem telemetria de sessões." />
          <MetricCard label="Subscrições" value="Não configurado" note="O modelo de planos e subscrições ainda não existe na base de dados." />
        </section>

        {overview ? (
          <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <RegistrationChart data={overview.registrations_by_day} dataUnavailable={overview.unavailable_sections.includes("profiles.registration_series")} />
            <section className="rounded-2xl border border-white/10 bg-white/[.045] p-5 backdrop-blur-xl sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-slate-400"><LocalizedText text="Acesso rápido" contentType="ui" /></p>
              <h2 className="mt-2 text-lg font-semibold text-white"><LocalizedText text="Operações administrativas" contentType="ui" /></h2>
              <div className="mt-5 grid gap-2">
                {[
                  ["Gestão de utilizadores", "/admin/users", "Consultar perfis, registos e estado de verificação"],
                  ["Funções e permissões", "/admin/permissions", "Consultar a matriz global de funções e capacidades atribuídas"],
                  ["Restrições de contas", "/admin/moderation/account-sanctions", "Aplicar, acompanhar ou revogar restrições fundamentadas"],
                  ["Moderação e denúncias", "/admin/moderation", "Analisar denúncias, recursos e medidas de segurança"],
                  ["Verificação de contas", "/admin/verification", "Rever identidade e pedidos de verificação"],
                  ["Instituições", "/admin/institutions", "Gerir a estrutura institucional"],
                  ["Analytics", "/analytics", "Consultar indicadores disponíveis"],
                  ["Frame · Migrações de produção", "/admin/frame", "Consultar o processo de aprovação autenticada e a execução protegida no GitHub"],
                ].map(([label, href, description]) => (
                  <a key={href} href={href} className="group flex items-center justify-between gap-4 rounded-xl border border-white/[.07] bg-black/10 p-4 transition hover:border-amber-200/25 hover:bg-white/[.05]">
                    <span><span className="block text-sm font-semibold text-slate-100">{label}</span><span className="mt-1 block text-xs text-slate-500">{description}</span></span>
                    <span className="text-lg text-amber-200 transition group-hover:translate-x-1">→</span>
                  </a>
                ))}
              </div>
            </section>
          </div>
        ) : null}

        {overview ? (
          <div className="grid gap-4 xl:grid-cols-2">
            <section className="rounded-2xl border border-white/10 bg-white/[.045] p-5 backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-slate-400"><LocalizedText text="Novas contas" contentType="ui" /></p><h2 className="mt-2 text-lg font-semibold"><LocalizedText text="Registos recentes" contentType="ui" /></h2></div><span className="text-xs text-slate-500">{overview.recent_registrations.length} <LocalizedText text="mais recentes" contentType="ui" /></span></div>
              <div className="mt-4 divide-y divide-white/[.07]">
                {overview.recent_registrations.length ? overview.recent_registrations.map((user) => (
                  <div key={user.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-100">{user.display_name}</p><p className="mt-1 font-mono text-[10px] text-slate-500">{shortId(user.id)}</p></div>
                    <time className="shrink-0 text-xs text-slate-500">{date(user.created_at)}</time>
                  </div>
                )) : <p className="py-6 text-sm text-slate-500">{overview.unavailable_sections.includes("profiles.recent_registrations") ? "Não foi possível carregar os registos recentes." : <LocalizedText text="Ainda não existem contas registadas." contentType="ui" />}</p>}
              </div>
            </section>
            <section className="rounded-2xl border border-white/10 bg-white/[.045] p-5 backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between gap-3"><div><p className="text-[11px] font-semibold uppercase tracking-[.16em] text-slate-400"><LocalizedText text="Rastreabilidade" contentType="ui" /></p><h2 className="mt-2 text-lg font-semibold"><LocalizedText text="Actividade administrativa" contentType="ui" /></h2></div><span className="text-xs text-slate-500">Audit log</span></div>
              <div className="mt-4 divide-y divide-white/[.07]">
                {overview.recent_activity.length ? overview.recent_activity.map((event) => (
                  <div key={event.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-100">{event.action.replace(/_/g, " ")}</p><p className="mt-1 text-[10px] text-slate-500">{event.resource_type || <LocalizedText text="Operação" contentType="ui" />} · {event.actor_user_id ? (event.actor_display_name || shortId(event.actor_user_id)) : <LocalizedText text="Sistema" contentType="ui" />}</p></div>
                    <time className="shrink-0 text-xs text-slate-500">{date(event.created_at)}</time>
                  </div>
                )) : <p className="py-6 text-sm text-slate-500">{overview.unavailable_sections.includes("audit_logs.recent_activity") ? "Não foi possível carregar o registo de auditoria." : <LocalizedText text="Ainda não existem operações no registo de auditoria." contentType="ui" />}</p>}
              </div>
            </section>
          </div>
        ) : null}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-[10px] text-slate-500">
          <span><LocalizedText text="ZION OS · Controlo de plataforma" contentType="ui" /></span>
          <span>{overview?.source === "live_database" ? <LocalizedText text="Indicadores obtidos directamente da base de dados" contentType="ui" /> : <LocalizedText text="Sem dados apresentados como reais enquanto a ligação não estiver validada" contentType="ui" />}</span>
        </footer>
      </div>
    </main>
  );
}

interface EventCardProps {
  title: string;
  description: string;
  date: string;
  location?: string;
  online?: boolean;
}

export default function EventCard({
  title,
  description,
  date,
  location,
  online = false,
}: EventCardProps) {
  return (
    <article className="zion-card group relative flex h-full flex-col overflow-hidden p-5 sm:p-6">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--zion-border-strong)] to-transparent" />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="zion-eyebrow">Evento</p>
          <h3 className="mt-2 text-lg font-semibold leading-snug tracking-tight text-[var(--zion-text)]">{title}</h3>
        </div>
        <span className="shrink-0 rounded-lg border border-[var(--zion-border)] bg-white/[0.035] px-3 py-2 text-xs font-medium text-[var(--zion-muted)]">
          {online ? "Online" : "Presencial"}
        </span>
      </div>
      <p className="mt-3 text-sm text-[var(--zion-gold)]">{date}</p>
      <p className="mt-4 flex-1 text-sm leading-6 text-[var(--zion-muted)]">{description}</p>
      {location && <p className="mt-4 border-t border-[var(--zion-border)] pt-3 text-sm text-[var(--zion-muted)]">{location}</p>}
      <button type="button" className="zion-button-primary mt-5 w-full sm:w-auto">
        Participar
      </button>
    </article>
  );
}

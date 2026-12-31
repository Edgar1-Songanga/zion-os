"use client";

interface StatCardProps {
  label: string;
  value: string;
  description?: string;
  icon?: React.ReactNode;
  className?: string;
}

export default function StatCard({
  label,
  value,
  description,
  icon,
  className = "",
}: StatCardProps) {
  return (
    <div className={`zion-card group relative isolate flex min-h-40 flex-col justify-between overflow-hidden p-5 sm:p-6 ${className}`}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[radial-gradient(circle,rgba(120,148,181,.13),transparent_68%)] transition-transform duration-500 group-hover:scale-110" />
      <div className="relative flex items-start justify-between gap-4">
        <p className="zion-eyebrow max-w-[75%]">{label}</p>
        {icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--zion-border)] bg-white/[0.035] text-[var(--zion-gold)] [&>svg]:h-5 [&>svg]:w-5">
            {icon}
          </span>
        )}
      </div>
      <div className="relative mt-5">
        <p className="text-3xl font-semibold tracking-[-0.045em] text-[var(--zion-text)] sm:text-4xl">{value}</p>
        {description && <p className="mt-2 text-sm leading-5 text-[var(--zion-muted)]">{description}</p>}
      </div>
    </div>
  );
}

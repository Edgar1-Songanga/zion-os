"use client";

interface ContentCardProps {
  title: string;
  type: string;
  description: string;
}

export default function ContentCard({ title, type, description }: ContentCardProps) {
  return (
    <article className="group min-w-0 rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_5px_20px_rgba(9,27,47,0.045)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_14px_34px_rgba(9,27,47,0.09)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="min-w-0 text-base font-semibold leading-6 tracking-tight text-slate-900">{title}</h3>
        <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{type}</span>
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <span className="text-xs font-medium text-slate-400">ZION OS</span>
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B2D4D]">
          Abrir área <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
        </span>
      </div>
    </article>
  );
}

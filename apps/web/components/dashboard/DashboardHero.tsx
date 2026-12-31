"use client";

export default function DashboardHero() {
  return (
    <section className="relative isolate overflow-hidden rounded-[26px] border border-[#183A58] bg-[#071E35] px-6 py-8 text-white shadow-[0_22px_58px_rgba(7,30,53,0.18)] sm:px-9 sm:py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-36 h-[26rem] w-[26rem] rounded-full border border-white/[0.08]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-20 h-[19rem] w-[19rem] rounded-full border border-[#C8A24A]/20" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(200,162,74,0.17),transparent_48%)]" />

      <div className="relative z-10 max-w-4xl">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#E0B85A]">ZION OS · Command Center</p>
        <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-[1.12] tracking-tight text-white sm:text-[2.75rem]">
          A Global Digital Ecosystem
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
          Connecting churches, ministries, communities and people through one intelligent institutional platform.
        </p>
        <div className="mt-7 flex flex-wrap gap-2">
          {["Global Community", "Spiritual Growth", "Digital Mission"].map((item) => (
            <span key={item} className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-2 text-xs font-semibold text-slate-100">
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

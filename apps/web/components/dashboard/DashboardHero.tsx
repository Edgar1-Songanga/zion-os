"use client";

export default function DashboardHero() {
  return (
    <section className="zion-theme-hero relative isolate overflow-hidden rounded-[30px] border border-[#D6B66B]/25 bg-[radial-gradient(ellipse_at_82%_0%,rgba(214,182,107,0.18),transparent_38%),linear-gradient(135deg,#171B24_0%,#0B0E14_58%,#101722_100%)] px-6 py-9 text-[#F7F5EF] shadow-[0_30px_90px_rgba(0,0,0,0.42)] sm:px-10 sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-40 h-[30rem] w-[30rem] rounded-full border border-[#D6B66B]/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-5 -top-24 h-[23rem] w-[23rem] rounded-full border border-[#D6B66B]/20" />
      <div aria-hidden="true" className="pointer-events-none absolute right-16 top-12 h-2 w-2 rounded-full bg-[#E5CB88] shadow-[0_0_26px_8px_rgba(214,182,107,.3)]" />
      <div className="relative z-10 max-w-4xl">
        <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#E5CB88]">ZION OS · Command Center</p>
        <h1 className="mt-5 max-w-4xl text-3xl font-semibold leading-[1.08] tracking-[-0.035em] text-[#F7F5EF] sm:text-[3.25rem]">
          A Global Digital Ecosystem
        </h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-[#B8C0CC] sm:text-base">
          Connecting churches, ministries, communities and people through one intelligent institutional platform.
        </p>
        <div className="mt-8 flex flex-wrap gap-2">
          {["Global Community", "Spiritual Growth", "Digital Mission"].map((item) => (
            <span key={item} className="inline-flex items-center rounded-full border border-[#D6B66B]/20 bg-white/[0.035] px-4 py-2 text-[11px] font-semibold tracking-wide text-[#E8E2D4]">
              {item}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

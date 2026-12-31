import ResaLiveFeed from "@/components/resa/ResaLiveFeed";
import CommunityCard from "@/components/resa/CommunityCard";
import ResaMinistryHub from "@/components/resa/ResaMinistryHub";
import Link from "next/link";
import ResaIcon from "@/components/resa/core/ResaIcon";
import SpiritualChat from "@/components/spiritual-chat/SpiritualChat";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const destinations = [
  { href: "/resa/reels", label: "Reels", detail: "<LocalizedText text="Vídeo curto" contentType="ui" />", icon: "story" as const },
  { href: "/resa/communities", label: "Comunidades", detail: "<LocalizedText text="Encontra pessoas" contentType="ui" />", icon: "users" as const },
  { href: "/resa/live", label: "Ao vivo", detail: "Participa em direto", icon: "live" as const },
  { href: "/resa/events", label: "Eventos", detail: "<LocalizedText text="O que vem a seguir" contentType="ui" />", icon: "calendar" as const },
];

export default function RESA() {
  return (
    <main className="mx-auto max-w-[1440px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1">
        <Link href="/" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#10213d] shadow-sm transition hover:border-sky-300 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
          <span aria-hidden="true">←</span> <LocalizedText text="Voltar ao portal ZION OS" contentType="ui" />
        </Link>
        <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">ZION OS · RESA</span>
      </div>
      <section className="relative mb-6 overflow-hidden rounded-[30px] border border-[#dce5f0] bg-white shadow-[0_18px_55px_rgba(15,35,65,0.06)]">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_90%_0%,rgba(87,145,221,0.13),transparent_34%),linear-gradient(115deg,#fff_0%,#f8fbff_62%,#eef4ff_100%)]" />
        <div className="relative flex flex-col gap-5 px-5 py-6 sm:px-8 sm:py-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-100 bg-white/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-sky-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <LocalizedText text="A rede está em movimento" contentType="ui" />
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-[-0.045em] text-[#091735] sm:text-4xl"><LocalizedText text="A tua comunidade." contentType="ui" /> <span className="text-sky-700"><LocalizedText text="Em conexão." contentType="ui" /></span></h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 sm:text-[15px]"><LocalizedText text="Descobre ideias, acompanha pessoas e participa em conversas que aproximam a comunidade." contentType="ui" /></p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[520px]">
            {destinations.map((item) => (
              <Link key={item.href} href={item.href} className="group rounded-2xl border border-white bg-white/85 p-3 shadow-[0_5px_18px_rgba(15,35,65,0.04)] transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eef4fb] text-[#12345a] transition group-hover:bg-[#10284a] group-hover:text-white"><ResaIcon name={item.icon} size={17} /></span>
                <span className="mt-2 block text-xs font-bold text-[#10213d]">{item.label}</span>
                <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">{item.detail}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mb-7 scroll-mt-24" aria-labelledby="resa-spiritual-assistant">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 px-1">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700"><LocalizedText text="Assistência espiritual para todos" contentType="ui" /></p>
            <h2 id="resa-spiritual-assistant" className="mt-1 text-2xl font-semibold tracking-tight text-[#0C1A3D]"><LocalizedText text="Conhece o ALPHA" contentType="ui" /></h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600"><LocalizedText text="O teu guia espiritual com IA: explora a Bíblia, esclarece dúvidas e constrói um percurso de crescimento. Disponível para todos os utilizadores autenticados, sem exigir pertença a uma organização." contentType="ui" /></p>
          </div>
        </div>
        <SpiritualChat />
      </section>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0" aria-label="<LocalizedText text="Mural RESA" contentType="ui" />">
          <ResaLiveFeed />
        </section>
        <aside className="space-y-5 xl:sticky xl:top-24" aria-label="<LocalizedText text="Descobrir no RESA" contentType="ui" />">
          <CommunityCard />
          <section className="overflow-hidden rounded-[26px] border border-[#dce5f0] bg-[#0b1c39] p-5 text-white shadow-[0_16px_40px_rgba(9,23,53,0.12)]">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-200"><LocalizedText text="Espaço de fé" contentType="ui" /></p>
            <h2 className="mt-2 text-lg font-semibold tracking-tight"><LocalizedText text="Crescer em comunidade" contentType="ui" /></h2>
            <p className="mt-1 text-sm leading-5 text-slate-300"><LocalizedText text="Estudo bíblico, serviço e iniciativas da igreja, ligados ao ZION." contentType="ui" /></p>
            <Link href="/sabbath-school" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-[#0b1c39] transition hover:bg-sky-50"><LocalizedText text="Abrir Escola Sabatina" contentType="ui" /> <span aria-hidden="true">→</span></Link>
            <Link href="/youth" className="ml-2 inline-flex items-center rounded-xl border border-white/20 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10">Ministério Jovem</Link>
          </section>
        </aside>
      </div>

      <div className="mt-8">
        <ResaMinistryHub />
      </div>
    </main>
  );
}

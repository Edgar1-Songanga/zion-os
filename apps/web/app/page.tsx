import Link from "next/link";
import DynamicBackground from "@/components/experience/DynamicBackground";

export default function Home() {
  return (
    <DynamicBackground theme="core">
      <main className="relative isolate flex min-h-[100dvh] items-center justify-center overflow-hidden px-5 py-8 text-white sm:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-1/2 top-[38%] h-[42rem] w-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.045]" />
          <div className="absolute left-1/2 top-[38%] h-[31rem] w-[31rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--zion-gold)]/[0.10]" />
          <div className="absolute left-1/2 top-[38%] h-[20rem] w-[20rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.055]" />
          <div className="absolute left-1/2 top-[38%] h-[58rem] w-[58rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--zion-gold)]/[0.055] blur-[110px]" />
          <div className="absolute inset-0 opacity-[0.16] [background-image:linear-gradient(rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.045)_1px,transparent_1px)] [background-size:72px_72px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        </div>

        <section className="relative z-10 mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-7xl flex-col">
          <header className="flex items-center justify-between border-b border-white/[0.09] py-5">
            <Link href="/" aria-label="ZION OS — início" className="group inline-flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--zion-gold)]/45 bg-white/[0.055] text-lg font-semibold text-[var(--zion-warm)] shadow-[0_0_28px_rgba(200,162,74,0.12)]">Z</span>
              <span className="text-xs font-semibold tracking-[0.28em] text-white/90">ZION OS</span>
            </Link>
            <Link href="/auth/sign-in?next=%2Fresa" className="rounded-full border border-white/15 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/65 transition hover:border-white/35 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zion-gold)]">
              Aceder ao RESA <span aria-hidden="true" className="ml-1 text-[var(--zion-warm)]">↗</span>
            </Link>
          </header>

          <div className="flex flex-1 flex-col items-center justify-center pb-12 pt-14 text-center sm:pb-16 sm:pt-20">
            <div className="mb-8 flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[0.34em] text-white/45 sm:text-[10px]">
              <span className="h-px w-8 bg-[var(--zion-gold)]/55" />
              Tecnologia ao serviço da missão
              <span className="h-px w-8 bg-[var(--zion-gold)]/55" />
            </div>

            <div className="relative">
              <div aria-hidden="true" className="absolute -inset-12 rounded-full bg-[var(--zion-gold)]/[0.07] blur-3xl" />
              <p className="relative text-[clamp(3.8rem,11vw,8.5rem)] font-semibold leading-[0.9] tracking-[-0.085em]">
                ZION<span className="text-[var(--zion-warm)]">OS</span>
              </p>
            </div>

            <div className="mt-8 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.3em] text-[var(--zion-warm)]/90 sm:text-xs">
              <span>Firmes na Palavra</span><span className="text-white/30">·</span><span>Unidos em Cristo</span>
            </div>
            <h1 className="mt-6 max-w-3xl text-2xl font-medium tracking-[-0.035em] text-white/90 sm:text-4xl">
              Um só acesso. O teu lugar na missão.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-white/55 sm:text-base">
              Entra no teu espaço institucional. A tua conta e as permissões atribuídas determinam automaticamente a tua área de trabalho.
            </p>

            <div className="mt-10 flex w-full max-w-md flex-col items-center gap-5">
              <Link href="/auth/sign-in?next=%2Fdashboard" className="group inline-flex min-h-14 w-full items-center justify-center gap-4 rounded-full border border-[var(--zion-gold)]/80 bg-[var(--zion-gold)] px-8 text-xs font-bold uppercase tracking-[0.19em] text-[var(--zion-dark)] shadow-[0_12px_50px_rgba(200,162,74,0.20)] transition duration-300 hover:-translate-y-0.5 hover:border-[var(--zion-warm)] hover:bg-[var(--zion-warm)] hover:shadow-[0_16px_60px_rgba(200,162,74,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-[#090d14]">
                Entrar no sistema <span aria-hidden="true" className="text-base transition-transform group-hover:translate-x-1">→</span>
              </Link>
              <Link href="/auth/sign-in?next=%2Fresa" className="inline-flex items-center gap-2 py-2 text-xs font-semibold uppercase tracking-[0.15em] text-white/55 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zion-gold)]">
                Ou entrar directamente no RESA <span aria-hidden="true" className="text-[var(--zion-warm)]">↗</span>
              </Link>
            </div>

            <p className="mt-9 text-xs text-white/40">
              Ainda não tens conta? <Link href="/auth/sign-up" className="font-semibold text-[var(--zion-warm)] underline decoration-[var(--zion-gold)]/40 underline-offset-4 hover:text-white">Criar conta</Link>
              <span className="mx-3 text-white/20">·</span>
              <Link href="/church-registration" className="text-white/55 underline decoration-white/20 underline-offset-4 hover:text-white">Registar organização</Link>
            </p>
          </div>

          <footer className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.09] py-5 text-[9px] uppercase tracking-[0.17em] text-white/30 sm:flex-row">
            <span>Powered by Magestade Pura Digital</span>
            <span>Ao serviço da humanidade</span>
          </footer>
        </section>
      </main>
    </DynamicBackground>
  );
}

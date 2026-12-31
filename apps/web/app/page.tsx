import Link from "next/link";
import DynamicBackground from "@/components/experience/DynamicBackground";

export default function Home() {
  return (
    <DynamicBackground theme="core">
      <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-5 py-10 sm:px-8 lg:py-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-0 h-[34rem] w-[60rem] -translate-x-1/2 rounded-full bg-[var(--zion-gold)]/[0.07] blur-[110px]" />
          <div className="absolute bottom-[-12rem] left-[-8rem] h-[28rem] w-[28rem] rounded-full bg-sky-400/[0.06] blur-[100px]" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
        </div>

        <section className="relative z-10 mx-auto w-full max-w-6xl text-white">
          <header className="flex items-center justify-between border-b border-white/10 pb-5">
            <Link href="/" aria-label="ZION OS — página inicial" className="inline-flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--zion-gold)]/40 bg-white/[0.06] text-sm font-bold tracking-tight text-[var(--zion-warm)] shadow-lg">Z</span>
              <span className="text-xs font-semibold tracking-[0.28em] text-white/85">ZION OS</span>
            </Link>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.24em] text-white/45 sm:block">Ecossistema digital institucional e comunitário</span>
          </header>

          <div className="mx-auto max-w-4xl pb-2 pt-14 text-center sm:pt-20">
            <p className="text-[10px] font-semibold uppercase tracking-[0.38em] text-[var(--zion-warm)] sm:text-xs">Firmes na Palavra · Unidos em Cristo</p>
            <h1 className="mt-5 text-5xl font-semibold tracking-[-0.055em] sm:text-7xl lg:text-8xl">
              ZION<span className="text-[var(--zion-warm)]">OS</span>
            </h1>
            <div className="mx-auto mt-6 h-px w-24 bg-gradient-to-r from-transparent via-[var(--zion-gold)] to-transparent" />
            <h2 className="mt-7 text-2xl font-medium tracking-tight text-white sm:text-4xl">Um ecossistema. Duas experiências.</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/65 sm:text-base">
              Tecnologia ao serviço da missão, da igreja e das pessoas. Escolha o ambiente onde pretende continuar.
            </p>
          </div>

          <section aria-label="Escolher ambiente" className="mx-auto mt-12 grid max-w-5xl gap-5 md:grid-cols-2 md:gap-6">
            <Link href="/auth/access" className="group relative isolate flex min-h-[18rem] flex-col overflow-hidden rounded-[1.7rem] border border-[var(--zion-gold)]/35 bg-[#101820]/65 p-7 shadow-[0_24px_80px_rgba(0,0,0,0.28)] backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-[var(--zion-gold)]/75 hover:bg-[#14202a]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zion-gold)] sm:p-9">
              <div aria-hidden="true" className="absolute -right-12 -top-16 -z-10 h-56 w-56 rounded-full border border-[var(--zion-gold)]/10 bg-[var(--zion-gold)]/[0.05] blur-2xl transition group-hover:bg-[var(--zion-gold)]/[0.10]" />
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--zion-warm)]">01 · Institucional</span>
                <span className="text-xl text-[var(--zion-warm)] transition-transform group-hover:translate-x-1" aria-hidden="true">↗</span>
              </div>
              <div className="mt-auto pt-12">
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">ZION OS</h2>
                <p className="mt-3 max-w-md text-sm leading-7 text-white/65">Administração, gestão e operações da igreja, com acesso definido pela identidade e pelas permissões da sua conta.</p>
                <span className="mt-7 inline-flex items-center gap-3 border-b border-[var(--zion-gold)]/60 pb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--zion-warm)]">Aceder ao ZION OS <span aria-hidden="true">→</span></span>
              </div>
            </Link>

            <Link href="/resa" className="group relative isolate flex min-h-[18rem] flex-col overflow-hidden rounded-[1.7rem] border border-white/20 bg-white/[0.055] p-7 shadow-[0_24px_80px_rgba(0,0,0,0.24)] backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-white/40 hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:p-9">
              <div aria-hidden="true" className="absolute -right-12 -top-16 -z-10 h-56 w-56 rounded-full border border-white/[0.07] bg-white/[0.035] blur-2xl transition group-hover:bg-white/[0.07]" />
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-white/55">02 · Comunidade</span>
                <span className="text-xl text-white/80 transition-transform group-hover:translate-x-1" aria-hidden="true">↗</span>
              </div>
              <div className="mt-auto pt-12">
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">RESA</h2>
                <p className="mt-3 max-w-md text-sm leading-7 text-white/65">Uma experiência de comunidade para conectar pessoas, partilhar, aprender e crescer na fé.</p>
                <span className="mt-7 inline-flex items-center gap-3 border-b border-white/35 pb-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/90">Entrar no RESA <span aria-hidden="true">→</span></span>
              </div>
            </Link>
          </section>

          <div className="mx-auto mt-10 flex flex-col items-center justify-center gap-4 text-center sm:flex-row">
            <Link href="/auth/sign-in" className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--zion-gold)] px-8 text-xs font-bold uppercase tracking-[0.15em] text-[var(--zion-dark)] shadow-[0_10px_35px_rgba(200,162,74,0.18)] transition hover:-translate-y-0.5 hover:bg-[var(--zion-warm)]">Iniciar sessão</Link>
            <Link href="/auth/sign-up" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/25 bg-white/[0.045] px-8 text-xs font-semibold uppercase tracking-[0.15em] text-white/85 backdrop-blur-md transition hover:border-white/45 hover:bg-white/[0.09]">Criar conta</Link>
          </div>

          <p className="mt-7 text-center text-xs text-white/45">
            Representa uma igreja ou organização?{" "}
            <Link href="/church-registration" className="font-medium text-[var(--zion-warm)] underline decoration-[var(--zion-gold)]/40 underline-offset-4 transition hover:text-white">Registar organização</Link>
          </p>

          <footer className="mt-16 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-5 text-[10px] uppercase tracking-[0.16em] text-white/35 sm:flex-row">
            <span>Powered by Magestade Pura Digital</span>
            <span>Ao serviço da humanidade</span>
          </footer>
        </section>
      </main>
    </DynamicBackground>
  );
}

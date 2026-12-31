import Link from "next/link";
import DynamicBackground from "@/components/experience/DynamicBackground";

export default function Home() {
  return (
    <DynamicBackground theme="core">
      <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-4 py-12 sm:px-6">
        <section className="relative z-10 mx-auto w-full max-w-5xl text-center text-white sm:px-4">
          <div className="mx-auto h-1 w-14 rounded-full bg-[var(--zion-gold)]" />

          <p className="mt-7 text-xs font-semibold uppercase tracking-[0.3em] text-white/70">
            ZION OS
          </p>

          <h1 className="mt-4 text-6xl font-semibold tracking-[0.08em] sm:text-8xl">
            ZION<span className="text-[var(--zion-warm)]">OS</span>
          </h1>

          <h2 className="mt-8 text-3xl font-semibold tracking-tight sm:text-5xl">
            The Future of Digital
            <br />
            Community Intelligence
          </h2>

          <p className="mx-auto mt-8 max-w-xl text-lg leading-8 text-white/75 sm:text-xl">
            One ecosystem.
            <br />
            One platform.
            <br />
            Millions connected.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/auth/sign-up" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--zion-gold)] px-9 py-4 font-semibold tracking-wide text-[var(--zion-dark)] shadow-[var(--zion-shadow-lg)] transition hover:-translate-y-0.5 hover:bg-[var(--zion-warm)]">
              CREATE ACCOUNT
            </Link>
            <Link href="/auth/sign-in" className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/30 bg-white/10 px-9 py-4 font-semibold tracking-wide text-white backdrop-blur-sm transition hover:bg-white/15">
              SIGN IN
            </Link>
            <Link href="/auth/access" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#C8A24A]/60 bg-black/10 px-9 py-4 font-semibold tracking-wide text-[var(--zion-warm)] backdrop-blur-sm transition hover:bg-white/10">
              ESCOLHER ÁREA DE ACESSO
            </Link>
          </div>

          <p className="mt-5 text-sm text-white/75">
            A representar uma igreja?{" "}
            <Link href="/church-registration" className="font-semibold text-[var(--zion-warm)] underline underline-offset-4">
              Registar organização
            </Link>
          </p>

          <section aria-label="Escolher ambiente" className="mx-auto mt-10 grid max-w-3xl gap-4 text-left sm:grid-cols-2">
            <Link href="/auth/access" className="group rounded-2xl border border-[var(--zion-gold)]/50 bg-black/30 p-5 text-white shadow-lg backdrop-blur-md transition hover:-translate-y-1 hover:border-[var(--zion-gold)] hover:bg-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zion-gold)]">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--zion-warm)]">Ambiente institucional</p>
              <h2 className="mt-2 text-2xl font-semibold">ZION OS</h2>
              <p className="mt-2 text-sm leading-6 text-white/70">Gestão da igreja, ministérios, secretaria, administração e operações institucionais.</p>
              <span className="mt-4 inline-flex font-semibold text-[var(--zion-warm)]">Entrar no ZION OS <span aria-hidden="true" className="ml-2 transition group-hover:translate-x-1">→</span></span>
            </Link>
            <Link href="/resa" className="group rounded-2xl border border-white/20 bg-white/10 p-5 text-white shadow-lg backdrop-blur-md transition hover:-translate-y-1 hover:border-white/40 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Ambiente de comunidade</p>
              <h2 className="mt-2 text-2xl font-semibold">RESA</h2>
              <p className="mt-2 text-sm leading-6 text-white/75">Rede social, comunidades, publicações, ligação entre pessoas e crescimento espiritual.</p>
              <span className="mt-4 inline-flex font-semibold text-white">Entrar no RESA <span aria-hidden="true" className="ml-2 transition group-hover:translate-x-1">→</span></span>
            </Link>
          </section>

          <div className="mt-12 grid gap-4 sm:mt-16 sm:grid-cols-3 sm:gap-5">
            {[
              ["Global", "Digital Network"],
              ["Millions", "Connected People"],
              ["100+", "Languages"],
            ].map(([value, label]) => (
              <div key={value} className="rounded-2xl border border-white/15 bg-black/20 px-5 py-5 shadow-lg backdrop-blur-md">
                <p className="text-3xl font-bold">{value}</p>
                <p className="mt-1 text-sm text-white/65">{label}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </DynamicBackground>
  );
}

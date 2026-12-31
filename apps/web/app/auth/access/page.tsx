import Link from "next/link";

export default function AccessProfilesPage() {
  return (
    <main className="min-h-screen bg-[var(--zion-light)] px-5 py-10 text-[var(--zion-dark)] sm:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-4xl flex-col justify-center">
        <header className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--zion-muted)]">ZION OS · Portal de acesso</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Escolha o ambiente.</h1>
          <p className="mt-3 text-sm leading-7 text-[var(--zion-muted)]">Duas experiências, uma identidade. Entre no ambiente pretendido; no ZION OS, a sua conta determina automaticamente a organização, função e permissões.</p>
        </header>

        <section aria-label="Ambientes disponíveis" className="mt-8 grid gap-5 md:grid-cols-2">
          <article className="flex flex-col rounded-3xl border border-[var(--zion-gold)]/50 bg-[var(--zion-primary)] p-6 text-white shadow-[var(--zion-shadow-lg)] sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--zion-warm)]">Ambiente institucional</p>
            <h2 className="mt-3 text-2xl font-semibold">ZION OS</h2>
            <p className="mt-3 flex-1 text-sm leading-7 text-white/75">Gestão e operações da igreja, organizações, ministérios e serviços institucionais. Uma única entrada para todos os utilizadores autorizados.</p>
            <Link href="/auth/sign-in" className="mt-7 inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--zion-gold)] px-5 py-3 font-semibold text-[var(--zion-dark)] transition hover:brightness-105">Entrar no ZION OS</Link>
            <p className="mt-3 text-xs text-white/60">Ainda não tem conta? <Link href="/auth/sign-up" className="font-semibold text-white underline underline-offset-4">Criar conta</Link></p>
          </article>

          <article className="flex flex-col rounded-3xl border border-[var(--zion-border)] bg-white p-6 shadow-[var(--zion-shadow-sm)] sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--zion-muted)]">Ambiente de comunidade</p>
            <h2 className="mt-3 text-2xl font-semibold text-[var(--zion-dark)]">RESA</h2>
            <p className="mt-3 flex-1 text-sm leading-7 text-[var(--zion-muted)]">Rede social, comunidades, publicações, ligação entre pessoas e crescimento espiritual.</p>
            <Link href="/resa" className="mt-7 inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--zion-border)] bg-[var(--zion-light)] px-5 py-3 font-semibold text-[var(--zion-dark)] transition hover:bg-slate-200">Entrar no RESA</Link>
          </article>
        </section>

        <p className="mt-7 text-center text-xs leading-6 text-[var(--zion-muted)]">No ZION OS, não precisa escolher Secretaria, Tesouraria, Ministério ou nível administrativo. As permissões são atribuídas à sua conta e verificadas pelo sistema.</p>
        <footer className="mt-5 text-center text-sm text-[var(--zion-muted)]"><Link href="/" className="font-semibold underline underline-offset-4">Voltar ao portal ZION OS</Link></footer>
      </div>
    </main>
  );
}

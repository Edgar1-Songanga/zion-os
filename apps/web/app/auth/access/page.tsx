import Link from "next/link";

export default function AccessProfilesPage() {
  return (
    <main className="min-h-screen bg-[var(--zion-light)] px-5 py-10 text-[var(--zion-dark)] sm:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-xl flex-col justify-center">
        <header className="rounded-3xl bg-[var(--zion-primary)] px-6 py-9 text-white shadow-[var(--zion-shadow-lg)] sm:px-10 sm:py-11">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/60">ZION OS · Acesso único</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Bem-vindo ao ZION OS.</h1>
          <p className="mt-3 text-sm leading-7 text-white/75">
            Uma só conta e uma única entrada. Depois de iniciar sessão, o ZION reconhece a sua organização, função e permissões e apresenta automaticamente o ambiente a que tem acesso.
          </p>
          <Link
            href="/auth/sign-in"
            className="mt-8 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--zion-gold)] px-6 py-3 font-semibold text-[var(--zion-dark)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Entrar no ZION OS
          </Link>
          <p className="mt-5 text-center text-sm text-white/70">
            Ainda não tem conta?{" "}
            <Link href="/auth/sign-up" className="font-semibold text-white underline underline-offset-4">
              Criar conta
            </Link>
          </p>
        </header>

        <section className="mt-5 rounded-2xl border border-[var(--zion-border)] bg-white p-5 shadow-[var(--zion-shadow-sm)]">
          <h2 className="text-sm font-semibold">Como funciona o acesso</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--zion-muted)]">
            Não precisa escolher Secretaria, Tesouraria, Ministério ou nível administrativo para entrar. A sua conta recebe as permissões autorizadas pela estrutura da sua igreja e organização: igreja local, campo, União ou Conferência Geral. Só verá as áreas e operações que lhe forem atribuídas.
          </p>
        </section>

        <footer className="mt-6 text-center text-sm text-[var(--zion-muted)]">
          <Link href="/" className="font-semibold underline underline-offset-4">Voltar ao portal ZION OS</Link>
        </footer>
      </div>
    </main>
  );
}

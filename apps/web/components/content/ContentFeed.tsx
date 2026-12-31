"use client";

export default function ContentFeed() {
  return (
    <section
      aria-labelledby="zion-library-empty-title"
      className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-[linear-gradient(145deg,#151a23_0%,#10141c_55%,#0d1118_100%)] px-6 py-12 text-center shadow-[0_24px_70px_rgba(0,0,0,0.24)] sm:px-10 sm:py-16"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#d6b66b]/55 to-transparent" />
      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#d6b66b]">
        Biblioteca ZION
      </p>
      <h2 id="zion-library-empty-title" className="mx-auto mt-3 max-w-xl text-xl font-semibold tracking-[-0.03em] text-[#f2f0ea] sm:text-2xl">
        Conteúdos de confiança, no momento certo.
      </h2>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[#a5adba]">
        Ainda não existem materiais editoriais publicados nesta biblioteca. Os conteúdos só serão apresentados quando estiverem disponíveis e devidamente verificados.
      </p>
    </section>
  );
}

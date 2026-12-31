"use client";

import ContentFeed from "./ContentFeed";

export default function ContentLibrary() {
  return (
    <main className="min-h-screen bg-[#090b10] px-4 py-8 text-[#f2f0ea] sm:px-7 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 border-b border-white/[0.08] pb-7 sm:mb-10 sm:pb-9">
          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#d6b66b]">
            ZION OS · Conhecimento
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">
            Biblioteca
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#a5adba] sm:text-base">
            Um espaço para materiais bíblicos, recursos de aprendizagem e conteúdos de apoio à vida espiritual.
          </p>
        </header>
        <ContentFeed />
      </div>
    </main>
  );
}

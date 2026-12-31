"use client";

import { useTranslation } from "@/components/i18n";

export default function LanguageSelector() {
  const { locale, locales, localeLabels, setLocale, t, dynamicTranslationUnavailable } = useTranslation();

  return (
    <label className="flex items-center gap-2">
      <span className="sr-only">{t("selectLanguage")}</span>
      <select
        value={locale}
        onChange={(event) => setLocale(event.target.value as typeof locale)}
        aria-label={t("language")}
        className="w-[82px] rounded-lg border border-[var(--zion-border)] bg-white px-1.5 py-2 text-[11px] text-[var(--zion-dark)] shadow-[var(--zion-shadow-sm)] outline-none transition sm:w-auto sm:rounded-xl sm:px-3.5 sm:text-sm hover:border-[var(--zion-sky)] focus:border-[var(--zion-sky)] focus:ring-4 focus:ring-[var(--zion-sky)]/10"
      >
        {locales.map((item) => (
          <option key={item} value={item}>
            {localeLabels[item]}
          </option>
        ))}
      </select>
      {dynamicTranslationUnavailable && (
        <span
          role="status"
          aria-live="polite"
          aria-label="A tradução automática de conteúdos dinâmicos não está disponível. Alguns textos podem permanecer no idioma original."
          title="A tradução automática de conteúdos dinâmicos não está disponível. Alguns textos podem permanecer no idioma original."
          className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800"
        >
          !
        </span>
      )}
    </label>
  );
}

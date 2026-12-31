"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "@/components/i18n";

type Props = {
  text: string;
  contentType?: "ui" | "dynamic" | "spiritual" | "system";
  className?: string;
};

export function LocalizedText({ text, contentType = "dynamic", className }: Props) {
  const { locale, translateText, dynamicTranslationUnavailable } = useTranslation();
  const [value, setValue] = useState(text);

  useEffect(() => {
    let active = true;
    if (!text.trim()) {
      setValue("");
      return;
    }
    if (locale === "pt-AO") {
      setValue(text);
      return;
    }

    // Never flash Portuguese source copy inside a different selected locale.
    setValue("");
    if (dynamicTranslationUnavailable) return;

    void translateText(text, contentType).then((translated) => {
      if (active && translated.trim()) setValue(translated);
    });
    return () => { active = false; };
  }, [text, locale, contentType, translateText, dynamicTranslationUnavailable]);

  return <span lang={locale} className={className} aria-busy={locale !== "pt-AO" && !value}>{value}</span>;
}

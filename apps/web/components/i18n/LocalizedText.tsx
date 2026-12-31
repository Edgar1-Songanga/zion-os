"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "@/components/i18n";

type Props = {
  text: string;
  contentType?: "ui" | "dynamic" | "spiritual" | "system";
  className?: string;
};

export function LocalizedText({ text, contentType = "dynamic", className }: Props) {
  const { locale, translateText } = useTranslation();
  const [value, setValue] = useState(text);

  useEffect(() => {
    let active = true;

    // Always render a usable source string first. A missing provider, offline
    // session, or unsupported language must never turn a control into blank UI.
    setValue(text);

    if (!text.trim() || locale === "pt-AO") return;

    void translateText(text, contentType).then((translated) => {
      if (active && translated.trim()) setValue(translated);
    });

    return () => {
      active = false;
    };
  }, [text, locale, contentType, translateText]);

  return (
    <span lang={locale} className={className} aria-busy={locale !== "pt-AO" && value === text}>
      {value}
    </span>
  );
}

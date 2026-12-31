import { readFile, readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const strict = process.argv.includes("--strict");
const provider = await readFile(resolve(root, "components/i18n/TranslationProvider.tsx"), "utf8");
const localeBlock = provider.match(/export const ZION_LOCALES = \[([\s\S]*?)\] as const;/)?.[1];
const sourceBlock = provider.match(/const sourceStrings = \{([\s\S]*?)\} as const;/)?.[1];
if (!localeBlock || !sourceBlock) throw new Error("Could not find ZION_LOCALES/sourceStrings declarations.");

const locales = [...localeBlock.matchAll(/"([a-zA-Z-]+)"/g)].map((match) => match[1]);
const keys = [...sourceBlock.matchAll(/(?:^|[,\n])\s*([A-Za-z_$][\w$]*)\s*:\s*"/g)].map((match) => match[1]);
const uniqueKeys = [...new Set(keys)];
const catalogDir = resolve(root, "components/i18n/catalogs");
const files = new Set((await readdir(catalogDir)).filter((name) => name.endsWith(".json")));
const registry = await readFile(resolve(catalogDir, "index.ts"), "utf8");

if (!provider.includes('process.env.NEXT_PUBLIC_ZION_TRANSLATION_RUNTIME === "true"')) {
  throw new Error("External translation must remain explicitly opt-in; offline catalogs are the free default.");
}

const errors = [];
const reports = new Map();
const catalogs = new Map();

for (const locale of locales) {
  const file = locale + ".json";
  if (!files.has(file)) {
    errors.push(locale + ": missing " + file);
    continue;
  }

  if (!registry.includes("./" + locale + ".json")) errors.push(locale + ": not imported in catalog registry");
  const exposedAsShorthand = registry.includes("  " + locale + ",");
  const exposedAsNamed = registry.includes('  "' + locale + '":');
  if (!exposedAsShorthand && !exposedAsNamed) errors.push(locale + ": not exposed by catalog registry");

  let catalog;
  try {
    catalog = JSON.parse(await readFile(resolve(catalogDir, file), "utf8"));
  } catch (error) {
    errors.push(locale + ": invalid JSON (" + error.message + ")");
    continue;
  }

  if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) {
    errors.push(locale + ": catalog must be a JSON object");
    continue;
  }

  const extra = Object.keys(catalog).filter((key) => !uniqueKeys.includes(key));
  if (extra.length) errors.push(locale + ": unexpected keys: " + extra.join(", "));
  catalogs.set(locale, catalog);
}

const english = catalogs.get("en") ?? JSON.parse(
  await readFile(resolve(catalogDir, "en.json"), "utf8"),
);
const portugueseAngola = catalogs.get("pt-AO") ?? JSON.parse(
  await readFile(resolve(catalogDir, "pt-AO.json"), "utf8"),
);

const missingEnglish = uniqueKeys.filter(
  (key) => typeof english[key] !== "string" || !english[key].trim(),
);
if (missingEnglish.length) {
  errors.push("en: required source strings missing: " + missingEnglish.join(", "));
}

const unexpectedFiles = [...files].filter((name) => !locales.includes(name.slice(0, -5)));
if (unexpectedFiles.length) errors.push("Unregistered catalog files: " + unexpectedFiles.join(", "));

for (const locale of locales) {
  const catalog = catalogs.get(locale);
  if (!catalog) continue;

  const missing = uniqueKeys.filter(
    (key) => typeof catalog[key] !== "string" || !catalog[key].trim(),
  );
  const englishMatches = locale === "en" ? 0 : uniqueKeys.filter(
    (key) => typeof catalog[key] === "string" && catalog[key] === english[key],
  ).length;
  const portugueseAngolaMatches = locale === "pt-AO" ? 0 : uniqueKeys.filter(
    (key) => typeof catalog[key] === "string" && catalog[key] === portugueseAngola[key],
  ).length;
  const distinctCandidates = uniqueKeys.filter(
    (key) => typeof catalog[key] === "string" && catalog[key].trim() &&
      catalog[key] !== english[key] && catalog[key] !== portugueseAngola[key],
  ).length;

  reports.set(locale, {
    present: uniqueKeys.length - missing.length,
    missing: missing.length,
    englishMatches,
    portugueseAngolaMatches,
    distinctCandidates,
  });

  if (strict && missing.length) {
    errors.push(locale + ": strict completeness check failed; " + missing.length + " source keys are missing");
  }
}

console.log("Catalog structure: " + locales.length + " locales; " + uniqueKeys.length + " source keys.");
console.log("Validation mode: " + (strict ? "STRICT (missing keys fail)" : "STRUCTURAL (incomplete beta catalogs are reported)") + ".");
console.log("Coverage report: values distinct from English/pt-AO are candidates only; this does not certify translation accuracy.");
for (const [locale, report] of reports) {
  console.log(
    locale + ": " + report.present + "/" + uniqueKeys.length + " keys present; " +
    report.missing + " missing; " + report.englishMatches + " exact English matches; " +
    report.portugueseAngolaMatches + " exact pt-AO matches; " +
    report.distinctCandidates + " distinct candidates (not linguistically verified)",
  );
}

if (errors.length) {
  console.error(errors.join(String.fromCharCode(10)));
  process.exitCode = 1;
} else {
  console.log(
    "Validated locale registration, JSON integrity, source-key integrity and offline-default policy. " +
    "Use --strict to require every locale to contain every source key.",
  );
}

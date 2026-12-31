import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const catalogDir = resolve(root, "apps/web/components/i18n/catalogs");
const locales = ["umb", "kmb", "osh", "kj"];
const [english, portuguese] = await Promise.all([
  readFile(resolve(catalogDir, "en.json"), "utf8").then(JSON.parse),
  readFile(resolve(catalogDir, "pt-AO.json"), "utf8").then(JSON.parse),
]);

const quote = (value) => '"' + String(value ?? "").replaceAll('"', '""') + '"';
const rows = [["locale", "key", "english_source", "pt_ao_source", "current_value", "review_status"]];
for (const locale of locales) {
  const catalog = await readFile(resolve(catalogDir, locale + ".json"), "utf8").then(JSON.parse);
  for (const key of Object.keys(english)) {
    const value = catalog[key] ?? "";
    const missing = !String(value).trim();
    rows.push([
      locale,
      key,
      english[key],
      portuguese[key] ?? "",
      value,
      missing ? "missing" : value === portuguese[key] ? "temporary_pt_ao_fallback" : value === english[key] ? "temporary_en_fallback" : "existing_unreviewed",
    ]);
  }
}

const output = rows.map((row) => row.map(quote).join("\t")).join("\n") + "\n";
const destination = resolve(process.cwd(), "i18n-translation-review.tsv");
await writeFile(destination, output, "utf8");
console.log("Exported " + (rows.length - 1) + " locale/key review rows to " + destination);
console.log("Values identical to pt-AO are marked temporary_pt_ao_fallback; values identical to English are marked temporary_en_fallback; other non-empty values are marked existing_unreviewed; blank values are marked missing. No translation quality is implied.");

# ZION / RESA — Community Translation Learning

## Purpose

Build a free-first, community-reviewed translation system for Angolan national
languages and other low-resource languages. The platform must improve over time
without presenting uncertain machine output as authoritative language.

## Current implementation facts

- Static UI catalogues are bundled in the web application.
- Dynamic AI translation is opt-in and requires a configured AI Gateway key and
  model on the API. It is not a free/offline translation engine.
- The default web setting keeps external runtime translation disabled.
- Missing catalogue entries fall back to the existing English/source catalogue.
- National-language catalogues are marked Beta and must remain visibly provisional
  until reviewed by competent speakers.

## Community learning lifecycle

1. A signed-in member submits a correction with source language, target language,
   source text, current wording (optional), proposed wording, content category,
   dialect/region (optional), and an explanation (optional).
2. The proposal is stored as `pending` in
   `public.zion_translation_suggestions`. The contributor can read their own
   submissions; other members cannot inspect private submissions.
3. A trusted language reviewer checks meaning, spelling, grammar, dialect,
   context, and consistency with the approved glossary.
4. A reviewer may approve or reject the proposal and must record reviewer identity,
   review time, and (where useful) a reason.
5. Only approved proposals may be promoted into a versioned translation memory
   and then into the relevant catalogue. Approval must be an explicit review action,
   never a vote-count threshold or an automatic model decision.
6. Published corrections are versioned and attributable. A later correction must
   not erase the earlier record or its provenance.

## Learning signals and safeguards

- Treat repeated independent corrections as a prioritization signal, not proof.
- Track locale, dialect/region, content type, source phrase, approved phrase,
  reviewer, review date, and catalogue version.
- Keep UI, administrative, doctrinal, Scripture, moderation, and safety language
  in separate review categories. Doctrinal and safety strings require a higher
  review standard.
- Never train a model on private member messages, prayers, pastoral conversations,
  profile content, or other personal content as a side effect of using translation.
- Do not use member feedback to infer ethnicity, religion, or identity.
- Preserve the original text whenever confidence is insufficient.
- Do not automatically merge dialect variants into one canonical phrase.

## Free-first operating model

The initial learning loop uses community proposals, a trusted reviewer queue,
and version-controlled JSON catalogues. It does not require a paid translation
API, model training, GPU hosting, or an external language service. Optional AI
assistance may be considered later, but it must be explicitly configured, costed,
and disabled by default.

## Security

The migration enables RLS. Authenticated members can submit only proposals
attributed to their own user ID and can read only their own proposals. There is
no client-side update/delete policy. Review and approval must be implemented
through a trusted server-side workflow using a narrowly scoped authorization
check; never expose the service-role key to the browser. The reviewer workflow
must verify a dedicated language-review permission, not merely that a user is
signed in or has a general member role.

## Rollout status

The database submission foundation is added by migration
`20261231193000_zion_translation_learning_feedback.sql`. A member-facing
submission interface, reviewer queue, promotion workflow, and automated catalogue
coverage tests are follow-up implementation work. Until those are implemented
and deployed, do not claim that the platform is already learning from user
corrections.

## Angolan and regional language expansion — 31 December 2026

The following beta catalogues now have structural parity with the English
source catalogue: 155 keys each, with no missing or extra keys at the time of
the repository check:

- `umb` — Umbundu
- `kmb` — Kimbundu
- `kj` — Kwanyama / Oshikwanyama (the existing locale code is retained)

This is catalogue coverage, not a claim of native-speaker certification. The
new dashboard strings are provisional working translations. They must remain
marked Beta and must not be treated as approved wording for doctrine, Scripture,
legal notices, safeguarding, moderation, or institutional governance until
reviewed by qualified speakers.

### Research references used

- Umbundu: Mundumbundu's free Portuguese–Umbundu dictionary, grammar notes,
  phrase examples, and guidance on regional variants:
  https://www.mundumbundu.ao/sobre
  https://www.mundumbundu.ao/temas/frases-comuns
  https://www.mundumbundu.ao/como-ler
- Kimbundu: Kimbundu.org dictionary and learning material, including greetings
  and thanks; additional grammar and usage context from Ciberdúvidas and
  educational material from the Methodist language programme:
  https://www.kimbundu.org/en/about
  https://www.kimbundu.org/en/learn/greetings
  https://ciberduvidas.iscte-iul.pt/artigos/rubricas/diversidades/a-lingua-kimbundu/351
  https://www.universidademetodista.ao/static/media/KMB.d52e466b.pdf
- Kwanyama: the openly accessible beginner guide *Hai ti! A Beginner's Guide to
  Oshikwanyama*, plus phrase and dialect references:
  https://www.wingolog.org/pub/hai-ti/hai-ti.pdf
  https://www.namibiana.de/en/oshikwanyama-oshiwambo-common-expressions-phrases-9789994573691-978-99945-73-69-l.html

These sources are research aids, not blanket authorization to copy a dictionary
or phrasebook. New catalogue text is authored for the interface, and every
term should be checked for dialect, register, orthography, and meaning by
speakers before being promoted from Beta.

### Quality gates before official status

1. Native or highly proficient speaker review for every user-facing string.
2. Separate review by content class; spiritual and doctrinal language receives
   review by a competent Adventist language reviewer as well.
3. Preserve dialect labels and record alternatives rather than silently
   flattening variants.
4. Run the catalogue checker and application build in CI.
5. Only after review, merge approved wording into the canonical catalogue and
   record reviewer, date, locale, and catalogue version.

### Additional catalogue coverage — 31 December 2026

The following catalogues were expanded from 111 to 155 keys to match the
English source catalogue:

- `kg` — Kikongo
- `cjk` — Cokwe / Chokwe
- `osh` — Oshiwambo
- `nyk` — Olunyaneka / Nyaneka-Humbi

Important: the 44 newly added dashboard values in these four files are copied
from the English source strings as explicit source-language fallback, not
represented as completed Kikongo, Cokwe, Oshiwambo, or Olunyaneka translations.
This preserves complete key coverage without fabricating linguistic accuracy.
The locale selectors must continue to show Beta. The translations must be
replaced through qualified speaker review before these catalogues are described
as fully localized.

Research references for future native-language translation and reviewer
verification:

- Kikongo greetings, conversational phrases, and learning examples:
  https://www.kikongo.mofeko.com/greetings.html
  https://www.kikongo.mofeko.com/phrases.html
  https://www.kiakongo.com/licao-01-ci01-kimbote/
- Cokwe / Chokwe greetings and common phrases:
  https://chokwe.mofeko.com/greetings.html
  https://omniglot.com/language/phrases/chokwe.htm
  https://lughayangu.com/post/common-chokwe-phrases
- Oshiwambo / Oshikwanyama phrase references (dialect must be identified per
  phrase; Oshindonga and Oshikwanyama must not be silently conflated):
  https://www.omniglot.com/language/phrases/oshiwambo.htm
  https://www.namtranslations.iway.na/page%20nine%20common%20expressions/oshindonga_page9.pdf
- Nyaneka-Humbi / Olunyaneka phrase references:
  https://nyaneka.mofeko.com/phrases.html

These references are starting points only. Reviewers must confirm the relevant
Angolan variety, dialect, orthography, register, and theological meaning. A
phrasebook from another country or dialect is not automatically authoritative
for Angolan usage.

### Further catalogue coverage — Luvale and Mbunda

The `lue` (Luvale) and `mck` (Mbunda) catalogues were also expanded from
111 to 155 keys. As with the four catalogues above, the 44 added dashboard
values are source-language English fallback strings, not claimed translations.
Both locales remain Beta and require qualified native-speaker review.

Research starting point for Luvale:
- https://lughayangu.com/post/common-luvale-phrases
- https://lughayangu.com/luvale

The search in this implementation pass did not establish a sufficiently
reliable Mbunda phrase or dictionary source. Do not invent Mbunda wording from
neighboring languages. Keep English fallback until a credible Mbunda lexicon,
learning resource, or native-speaker reviewer is available.

### Kinyarwanda and broader Angola coverage — 31 December 2026

The existing `rw` locale is now populated with 155 keys and is already wired
into the locale registry and Rwanda country default. It contains 93 provisional
Kinyarwanda interface strings and 62 English source fallbacks. It remains Beta;
these draft strings require review by proficient Kinyarwanda speakers before
being treated as approved product language. Kinyarwanda is official in Rwanda
and is also spoken in communities in the Democratic Republic of Congo, Uganda,
Burundi, and Tanzania. Do not map Kenya or Zambia to Kinyarwanda as their
country default.

Kinyarwanda research references used for initial draft terminology and review:

- African Development Bank, *Survival Kinyarwanda Vocabulary*:
  https://www.afdb.org/fileadmin/uploads/afdb/Documents/Knowledge/2014_AM_-_Survival_Kinyarwanda_Vocabulary_-_Copie.pdf
- Kinyarwanda lessons and useful expressions:
  https://kinyarwanda.com/wp-content/uploads/2021/12/learn-kinyarwanda.pdf
- Omniglot Kinyarwanda phrase reference:
  https://www.omniglot.com/language/phrases/kinyarwanda.php
- University of Wisconsin Kinyarwanda background and regional distribution:
  https://wisc.pb.unizin.org/lctlresources/chapter/introduction-and-background-of-kinyarwanda/

#### Angola language expansion priority

The 2024 Angola census questionnaire lists 36 national-language response
categories, including Mbongala, Cokwe, Ifyoti/Fiote, Oxihelelo/Herero, Humbi,
Handa, Kimbundu, Kikongo, Oxikwanyama, Khoi Khoi, Khoisan, Kimbali, Kisumbe,
Kiswahili, Lucumai, Lunda, Luchazi, Luvale, Mbunda, Muhumbi, Mwalabi,
Mucilengue, Muko, Mukubale, Mudimba, Mumbalga, Olunyaneka, Ngoya, Ngangela,
Sela, Sikabunda, Songo, Umbundu, Ukumbi, and Angolan Sign Language. The
census report groups several local varieties under broader regional labels;
this must not be mistaken for proof that all are interchangeable dialects.

The definitive census report identifies Umbundu, Kimbundu, Cokwe, Kikongo,
Olunyaneka, Oxikwanyama, Nganguela, Ifyoti, Muhumbi, and Luvale among the
reported mother tongues. It notes that Kimbundu includes Mbongala, Songo and
Ngoya; Olunyaneka includes Humbi, Handa, Mucilengue, Sela and Kimbali; Nganguela
includes Luchazi, Mbunda and Ukumbi; and Kwanhama includes Herero and Mudimba.
Use these official groupings as a planning aid, not as a reason to erase local
names, speaker identity, or dialect choices.

Sources:
- INE Angola, 2024 census language questionnaire:
  https://censo2024.ine.gov.ao/BENGO.pdf
- INE Angola, definitive 2024 census results, language section:
  https://censo2024.ine.gov.ao/Relatorio_Resultados_Definitivos_Censo.pdf
- Government of Angola, provincial language information:
  https://governo.gov.ao/angola/provincias

Next Angola language candidates, in practical order, are Ngangela (including
its locally identified varieties), Fiote/Ifyoti, Herero/Oxihelelo, Humbi and
Handa within the Olunyaneka language context, then Songo, Lunda, and other
census-listed local languages. Before adding each as a selectable locale,
confirm its language identifier, orthography, dialect scope, and a reviewer or
reliable lexicon. Do not assign guessed ISO codes or silently merge a local
language into a neighbouring catalogue. Angolan Sign Language requires its
own language-accessibility workstream rather than a text translation catalogue.

#### Measurement correction

The catalogue checker now distinguishes actual localized values from exact
English-source fallbacks. A key existing in JSON is only structural coverage;
it is not counted as translated when its value exactly matches the English
source. Report both figures so a 155/155 key catalogue cannot be misrepresented
as 100% linguistic translation.

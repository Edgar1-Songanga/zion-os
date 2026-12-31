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

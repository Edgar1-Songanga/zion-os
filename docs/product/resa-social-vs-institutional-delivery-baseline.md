# RESA social distribution vs ZION institutional delivery — implementation baseline

**Status:** Repository audit and implementation contract. This document is not a claim that circulars or member association are implemented.

## 1. Non-negotiable product separation

### Institutional circulars
- Governed by the ZION organizational hierarchy.
- Publication scope is determined by the issuing authority and canonical organization tree.
- A local church cannot self-expand a circular to Mission-wide reach. It requests Mission publication; an authorized Mission actor approves and issues it.
- Distribution is mandatory to the eligible institutional audience in the selected scope, independent of follows, engagement or social ranking.
- The durable in-app circular inbox is canonical. Push/email/SMS are supplemental.
- Track published, delivered/available, read and explicitly acknowledged as different states.

### RESA Live
- A social broadcast, not an institutional circular and not subject to church/Mission/Union publication hierarchy.
- Public Live can be discovered by any eligible RESA user worldwide, subject to authentication, safety/moderation and platform access policy.
- Followers-only Live is visible to followers; community, organization and private modes remain explicit creator-selected access modes.
- Users may enter through following, discovery/recommendation, invitation or sharing. Shares and invitations can expand discovery, but must not override private or restricted visibility.
- The recommendation system may rank public Lives, but ranking must not be the only way a user can access a Live: public profile/live discovery and share links should remain available.
- Do not claim a TikTok-equivalent recommendation system exists until Live-specific candidate generation, ranking, safety filters, metrics and experimentation are implemented and measured.

## 2. Repository findings verified on main

### RESA identity and ZION membership
- public.profiles.id is the RESA/Supabase Auth user ID. ProfileService.getOrCreate() reads or creates a profile for auth.users.id.
- public.zion_person_identities is a separate global institutional person identity. church_member_records.person_identity_id points to it, and the same person identity can be preserved across accepted church transfers.
- The inspected schema and service paths do not establish a direct, consented association between a RESA profiles.id / Auth user and a zion_person_identities.id. No safe member self-service association API was found in the inspected paths.
- find_zion_member_identity_candidates is intentionally staff-only (church.members.manage) and returns candidate member details. It must not be exposed to public RESA or used to disclose whether a third party is a church member.
- Existing church member list/create/update operations are staff workflows and must remain protected. The public member portal requires a separate, narrowly scoped self-service association request/verification path.
- Consequence: Block 1 must introduce a governed link between a RESA user and the existing global ZION person identity, not a second person registry. The link must be consented, verified by an approved method, scoped/purpose-bound, auditable, conflict-safe and revocable without deleting institutional records.

### Existing institutional-to-RESA bridge
- public.resa_institutional_publications currently projects explicitly public Sabbath School classes and Youth Club activities into RESA.
- Its current RLS policy permits authenticated reads of active projected publications. This is a public institutional discovery surface, not a circular distribution engine.
- The existing bridge does not provide circular authoring, approval, hierarchical audience resolution, per-member delivery state, mandatory acknowledgement or a durable circular inbox.
- ResaSocialService.feed() already reads institutional publications as a separate stream for social feed modes other than following; this is an existing foundation for public institutional discovery, not proof of reliable Mission-wide circular delivery.
- Do not broaden this public projection table to carry restricted or member-specific circular content. Build a separately governed circular domain and delivery mechanism, then expose authorized projections to RESA.

### Existing RESA Live access
- resa_live_sessions already supports public, followers, community, organization and private visibility.
- private.resa_has_live_access() checks public access, follower relationship, community membership, organization membership and explicit private grants. RLS uses this function for session and chat access.
- Public visibility is therefore not constrained by church hierarchy; followers visibility is relationship-scoped.
- ResaRecommendationService currently scores content using follow relationship, interactions, saves, freshness, spiritual relevance, dwell/completion and learned topic interest, then diversifies authors/topics. The inspected service is a content-ranking service; it does not prove a complete Live-specific TikTok-style discovery pipeline.
- Keep Live's social audience model separate from circular delivery. Never let public/recommendation distribution bypass the RLS visibility contract.

## 3. First implementation block — identity association

Before building member service forms, the platform must:
1. Inspect actual production schema, RLS policies and all existing identity-link tables/functions in Supabase.
2. Confirm whether a suitable RESA-to-ZION person association already exists in production; GitHub search alone is not enough to prove absence.
3. If absent, design a minimal association record referencing auth.users and existing zion_person_identities, with explicit consent, status, purpose, organization/member reference, verification provenance, reviewer, timestamps and append-only audit.
4. Use non-enumerating public responses. The member must not receive candidate names, membership numbers or confirmation that a named third party exists.
5. Require secure proof/authorized Secretariat review before activating the association. A name and date of birth match alone is not sufficient proof.
6. Ensure an association is invalidated/re-reviewed after transfer, membership status change, dispute or revocation, while preserving institutional records and history.
7. Add API and RLS tests for self-access, other-member denial, cross-church denial, duplicate/conflicting links, unauthorized staff and revoked associations.

Only after the data model and authorization boundary are verified should we add the member-facing Secretariat portal and services.

## 4. Implementation order

1. Identity association and church selection/verification.
2. Member-facing institutional directory and Secretariat page.
3. Configurable service catalogue.
4. Canonical requests, including recommendation/travel letters, visitor arrival confirmation and transfer workflow.
5. ZION staff processing and controlled document release.
6. Member request centre and notifications.
7. Institutional circular domain and guaranteed hierarchical delivery.
8. Live discovery improvements as a separate social product workstream, respecting existing access modes.
9. End-to-end security, load, retry, observability and production verification.

## 5. Release honesty

A specification, migration file, UI mock-up or successful TypeScript build is not proof of a working feature. Each block needs persistent database state, backend enforcement, member/staff UI, tests, operational monitoring and production smoke evidence. Report code, migration, CI and deployment status separately.


## 6. Production database verification — 2026-12-31

Read-only inspection was performed against the connected ZION Supabase production project.

- public.profiles, public.church_member_records, public.organization_memberships, public.resa_live_sessions and public.resa_institutional_publications exist.
- public.zion_person_identities does not exist in the inspected production schema (to_regclass returned NULL).
- public.church_member_records.person_identity_id is absent in the inspected production schema.
- The migration files in the repository that define the global person identity and candidate-discovery audit were not found in the queried supabase_migrations.schema_migrations records.
- Therefore, the repository contains a planned/committed identity foundation that is not reflected in the inspected production database. Do not build the RESA association flow on the assumption that it is already deployed.
- This discrepancy is a release-blocking dependency for Block 1. First reconcile migration history, pending migrations, existing member records and transfer dependencies. Do not apply the identity migration blindly: it backfills identities and changes transfer semantics and must be tested against a production-equivalent snapshot.
- Production currently has the existing RESA social profiles and ZION organization membership records, but these do not establish a verified RESA-to-church-member-record link.

**Next safe action:** inspect migration ledger completeness, current RLS policies and transfer tables/functions; then prepare a tested migration sequence for the missing identity foundation. No production DDL was executed in this audit.


### Additional production findings — membership and transfer integrity

- Production RLS on church_member_records is scoped through private.has_org_permission for church.members.read / church.members.manage. There is no self-service member-record read policy for RESA users. Preserve this boundary.
- organization_memberships currently supports a user's own membership request in PENDING state with the member role, and administrative membership management. This is an institutional access/role relationship; it is not a verified link to a specific church_member_records row and must not be repurposed as one.
- Production church_member_transfers and its status/history triggers exist.
- The production apply_church_member_transfer_acceptance() function inspected from pg_proc only changes the origin church_member_records row to TRANSFERRED. It does not create a destination membership record or preserve a shared global person_identity_id.
- The repository migration 20261110160000_global_member_identity_transfer_integrity.sql describes a materially stronger transfer implementation (global person identity, destination record creation and atomic origin status change), but that migration is absent from the production migration ledger queried during this audit and its expected table/column are absent.
- Therefore, do not rely on the repository's stronger transfer semantics as deployed behavior. The migration gap affects both member identity and transfer integrity and must be reconciled as a single dependency, with duplicate/conflict, rollback and historical data tests before production application.
- Production RLS policy definitions for church_member_records were inspected and are organization-permission scoped. No policy should be weakened to make the RESA self-service portal work; use a dedicated, verified, purpose-limited association endpoint/function.


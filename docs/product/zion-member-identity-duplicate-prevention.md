# ZION member identity — duplicate prevention and production reconciliation

**Status:** Verified production audit and migration defect analysis. This document does not change production data or schema.

## Non-negotiable identity invariant

A real person has one canonical ZION person identity. A church membership is a scoped relationship to that person, not a second person. A transfer preserves the same identity and changes the membership relationship/history; it must never manufacture a second global person.

The platform must distinguish:
- **Person identity:** one canonical person across the institution.
- **Local membership:** that person's membership record within one church/organization and its lifecycle.
- **RESA account:** a separate authentication/profile identity, linkable only through explicit consent and verified association.
- **Institutional roles:** access grants, not proof of identity or church membership.

Allowed: one person has membership records in different churches over time, with transfer history and controlled destination activation.
Forbidden: two active membership records for the same canonical person in the same church; duplicate global identities for a verified official identifier; silent identity merges; creating a new identity merely because a member transfers or registers on RESA.

## Production facts verified on 2026-12-31

Read-only inspection of the connected production database established:
- `public.church_member_records` currently contains **1 row** (1 ACTIVE); that row has birth date, email and phone populated.
- `public.zion_person_identities` does not exist in production.
- `church_member_records.person_identity_id` does not exist in production.
- The production migration ledger contains neither `20261110160000` nor `20261113130000`.
- Existing unique indexes include `(organization_id, member_number)` and the record primary key. There is no canonical person identity uniqueness constraint in production.
- The production `apply_church_member_transfer_acceptance()` function only marks the origin record TRANSFERRED. It does not create a destination record or preserve a shared identity.

The single existing row is not evidence that the full system is duplicate-free. It only means the current production sample is small; prevention must be enforced at database level before broader onboarding.

## Defect found in the repository migration sequence

The proposed migration `20261110160000_global_member_identity_transfer_integrity.sql` creates the global identity table and a unique index on `(organization_id, person_identity_id)`, then installs an atomic transfer function that inserts the destination membership using the source identity.

The subsequent migration `20261113130000_zion_identity_candidate_discovery.sql` installs a BEFORE INSERT candidate guard on `church_member_records`. That guard rejects a new row when it finds an exact normalized first-name + last-name + birth-date match in an organization where the actor has member-management permission.

**The two migrations conflict:** when the transfer function inserts the destination row, the candidate guard can see the still-existing origin row and reject the legitimate transfer as a possible duplicate. The transfer then rolls back. The current migration test setup must explicitly exercise this exact trigger interaction; a test that manually creates or omits triggers is not sufficient.

The candidate guard is also not a global identity proof:
- Names + date of birth are not unique identifiers and can collide for different people.
- Its authorization-filtered query only sees organizations the actor can manage, so it cannot guarantee global duplicate prevention.
- A legitimate transfer is expected to create a second local membership record in a different organization, so a generic duplicate block cannot distinguish transfer from a new enrolment without trusted workflow context.
- The guard must not auto-link or merge identities.

## Required correction before production deployment

1. Replace the generic insert guard with a workflow-aware database invariant. A transfer may create the destination record only from the trusted acceptance function, under a transaction-scoped transfer context or an equivalent private, unforgeable mechanism. Ordinary member creation must not be able to claim this exception.
2. Keep the unique constraint on `(organization_id, person_identity_id)` as the final same-organization duplicate barrier.
3. Require a verified, server-generated HMAC of an official identifier for strong global identity matching where legally and operationally appropriate. Never store the raw identifier or an unkeyed hash. Enforce uniqueness only for verified identifiers and handle missing identifiers through human review.
4. Treat name/date-of-birth matches as review signals, never as proof. Ambiguous cases must be quarantined for authorized Secretariat review; do not expose candidate records to RESA users.
5. Ensure the transfer function locks the source membership, verifies origin/destination and current status, creates exactly one destination membership with the same person identity, marks the origin transferred, and records a durable transfer history in the same transaction.
6. Add idempotency and concurrency protection so duplicate acceptance requests cannot create multiple destination memberships.
7. Audit identity link, unlink, rejection, merge resolution and transfer decisions. Never physically delete historical membership or audit evidence as a deduplication shortcut.
8. Reconcile the migration ledger with actual schema before applying anything. Do not mark migrations as applied manually to conceal drift.

## Mandatory regression tests

- Two concurrent attempts to create the same person's membership in one church: exactly one succeeds.
- A second active membership for the same person in the same church: rejected by the database unique invariant.
- A valid transfer to a different church: accepted once, same global identity, origin becomes TRANSFERRED, destination becomes ACTIVE.
- Repeated/replayed transfer acceptance: no second destination row.
- Transfer when destination already has that identity: safe conflict and no partial origin update.
- Different people with identical names and birth dates: never auto-merged; human review required.
- Similar names, missing dates or missing official identifiers: no unsafe auto-link.
- Unauthorized actor cannot enumerate candidates or create/link identity.
- RESA cannot query member records or discover whether another person is a church member.
- Rollback on any transfer failure leaves both memberships and history consistent.
- Migration can be applied to a production-equivalent database with existing records without silent data loss.

## Release gate

Do not deploy the identity migrations or member self-service association until the trigger conflict is fixed, the migration sequence passes the regression suite, the existing production member is safely backfilled, the ledger is reconciled, and RLS/advisor checks pass. The member-facing portal and transfer UI must use this one canonical identity model; no parallel person registry is permitted.


## Repository correction applied on 2026-12-31

The source migration and regression suite were corrected after reviewing the actual trigger interaction:

- The insert guard now serializes and blocks exact normalized name + birth-date matches **within the target church only**. It no longer rejects a valid cross-church transfer merely because the source membership still exists.
- Cross-church matches remain visible only through the authorized candidate-review RPC and are not automatically linked.
- The guard no longer depends on `auth.uid()` or the caller's visibility of other churches, so service-mediated inserts cannot bypass the same-church check.
- Global official-identifier uniqueness now requires both an HMAC and a non-null server verification timestamp. An unverified HMAC cannot claim the globally unique identifier slot.
- Regression SQL now covers a valid transfer through the real acceptance trigger, identity preservation, origin status update, replay idempotency, same-church duplicate rejection, and verified-identifier uniqueness.

These are repository changes only. GitHub has not yet reported a CI run or status check for the latest commit, so the regression is **not yet marked as passed**. Production remains unchanged.

## Remaining correctness gate

The name/date-of-birth guard is intentionally a conservative same-church duplicate signal, not a universal identity proof. It can still flag two genuinely different people with identical names and birth dates. A reviewed exception workflow is required before such a record can be admitted safely; the system must not silently merge them or provide a caller-controlled bypass. Records without a birth date also need a controlled review path. The production identity migration sequence and ledger drift must be reconciled before deployment.


## Additional API path audit

The API implementation was inspected after the SQL correction:

- The online `ChurchMembersService.create()` path calls `find_zion_member_identity_candidates` before inserting when a birth date is supplied. Production currently does not have this RPC, so this path is not schema-compatible until the identity migration is installed.
- The offline `syncOffline(..., action='create')` path currently calls `sync_church_member_offline` directly and does not run the cross-church candidate search first. The database insert guard protects exact same-church name/date-of-birth duplicates, but this offline path is not yet protected by the cross-church review rule.
- Do not solve this by weakening the database guard or by silently allowing an offline insert when the candidate RPC is missing. The API and database migration need a coordinated release: candidate check, conflict response with review context, and a safe offline retry after authorized review.
- The production recheck on 2026-12-31 confirmed the identity table, identity column, candidate RPC and candidate guard are absent; the production database has one member record and no transfer records. The transfer acceptance function is present but is the older implementation.


## Offline creation parity correction — 2026-12-31

The API's offline create path now performs the same permission-scoped identity-candidate lookup as the online create path whenever a valid birth date is supplied. If candidates are found, it returns a conflict and does not call the offline synchronization RPC. A unit regression test was added to assert that behaviour.

This closes the previously identified gap for offline creates with a birth date at the application layer. It does not replace the database trigger, which remains the concurrency boundary for exact same-church duplicates.

## Verification status after this change

- API source and unit test changes are committed to `main`.
- GitHub currently reports no workflow runs and no combined status entries for the latest commit. Therefore these tests have not been verified as passing.
- Production database remains unchanged.
- Records created without a birth date are still a policy gap: exact name/date matching cannot run. Do not claim universal duplicate prevention until an audited manual-review/exception workflow is implemented for missing or ambiguous identity attributes.

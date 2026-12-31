# ZION / RESA — Institutional Circulars and Guaranteed Audience Delivery

**Status:** Product and engineering specification; not a claim that the feature is implemented or deployed.
**Scope:** Official circulars, notices and institutional communications published by authorized church entities and delivered to the correct member audience across ZION and RESA.

## 1. Product objective

Every authorized institutional entity must be able to issue an official circular from its institutional page. A circular must be published in the issuer's page and distributed to the correct audience according to the issuer's organizational scope. It must also appear in the RESA experience of every eligible member in that scope.

Institutional circulars are not ordinary social posts. They use a dedicated high-priority distribution channel and must not depend on a recommendation algorithm, follower graph, engagement ranking or a member happening to follow the issuing page.

The platform must guarantee that every eligible account has the circular made available in its institutional feed/inbox and that delivery attempts are tracked. It cannot honestly guarantee that a person physically reads a message; therefore distinguish **published**, **made available/delivered**, **notification sent**, and **read/acknowledged**.

## 2. Organizational scope and audience resolution

A circular is issued by one authorized organization and has an explicit audience scope.

- **Local church:** visible on that church's institutional page and delivered to active, verified members associated with that church.
- **District:** visible in the district page and the pages of the local churches within its authorized district scope; delivered to eligible members of those churches.
- **Mission / Conference:** visible in the issuing Mission/Conference page and in all subordinate church pages within its effective organizational jurisdiction; delivered to eligible members of those subordinate churches.
- **Union:** distributed to the authorized subordinate Missions/Conferences, churches and eligible members within that Union.
- **Division:** distributed to its authorized subordinate institutional scope and eligible members within it.
- **General Conference:** distributed only to the worldwide or explicitly selected institutional audience defined by its authority and publication settings.

The exact hierarchy must come from ZION's canonical organization relationships and active effective dates. Do not infer jurisdiction from similar names, text labels, geography alone or client-provided organization IDs.

A Mission circular must reach every eligible church under that Mission, not churches with a similar name or churches under another Mission. A church circular must not leak into neighbouring churches. If the hierarchy changes, preserve the audience and organizational scope resolved at publication time for audit, while applying any explicitly defined policy for future membership changes.

## 3. One publication, multiple surfaces

A circular is stored once as a canonical institutional publication with one stable ID. It is rendered consistently in:
1. the issuer's institutional page;
2. the relevant subordinate church/organization pages, where the issuer's scope requires it;
3. each eligible member's RESA institutional feed / circulars inbox;
4. the member's notifications centre.

Do not create independent copies that can diverge. Child pages may show the inherited circular with clear issuer attribution, such as “Issued by Mission X”, and a link to the canonical publication.

The RESA home/feed must include a dedicated institutional communications lane. Circulars are prioritized above ordinary social content and must not be suppressed by engagement ranking. The member should also have a persistent “Circulares oficiais” area so the message remains discoverable after it leaves the top of the feed.

## 4. Delivery guarantees and acknowledgement

Use a reliable server-side fan-out pipeline, not a best-effort frontend loop:
- Resolve the audience from authoritative active membership and organization hierarchy data.
- Persist the publication and audience-scope snapshot transactionally.
- Create durable delivery records or equivalent cursor-based delivery state for each eligible recipient.
- Use a transactional outbox / retryable worker so transient failures do not silently lose recipients.
- Make processing idempotent; retries must not create duplicate circulars or duplicate unread items.
- Track delivery state, retry count, last error and timestamps.
- Reconcile expected audience counts against created delivery records and surface failures to the issuer/admin.
- Support large audiences with batching, pagination, back-pressure and queue monitoring.
- New eligible members after publication must follow a documented policy: either receive active circulars within their effective scope or only circulars published after their membership begins. This must be configurable by circular type and governance policy, not accidental.

Push, email or SMS are supplementary channels, subject to user preferences, verified contact details, provider availability and legal requirements. The in-app institutional inbox is the canonical delivery channel. If a push notification fails, the circular must still remain available in RESA.

## 5. Read receipts and mandatory acknowledgement

Support distinct communication modes:
- **Informational:** available to all in-scope members; read receipt may be recorded when opened.
- **Acknowledgement required:** member must explicitly acknowledge receipt; show outstanding and completed counts to authorized issuers.
- **Urgent:** prominent priority treatment and immediate in-app notification; additional channels only where enabled and permitted.

Opening a circular is not the same as acknowledging it. Acknowledgement must be an explicit action, timestamped and attributable to the authenticated member. Do not claim that a circular was read merely because it was delivered or appeared in the feed. Where a member has no active RESA account, report that the person is outside the digitally reachable audience; do not fabricate delivery.

## 6. Authoring, authority and governance

- Only actors with an active permission to publish circulars for the exact issuing organization and scope can create or publish.
- The issuer's role and delegated authority must be validated server-side. A local church secretary cannot issue a Mission-wide circular unless separately authorized for that scope.
- Support draft, preview, submit-for-approval, approved, scheduled, published, amended, withdrawn and expired states as required by governance policy.
- Higher-scope circulars must not be editable or withdrawn by lower-scope administrators.
- Preserve issuer, approver, publication time, audience scope, content version, amendment history and withdrawal reason.
- Material corrections should create a version/amendment event and notify the same eligible audience; never silently rewrite the historical record.
- Clearly distinguish official circulars from ordinary posts, personal opinions, department announcements and external content.

## 7. Content, attachments and presentation

A circular should support:
- official title, reference/number, issuing organization and department;
- body with safe rich text;
- issue date, effective date, expiry date where relevant;
- priority and communication mode;
- approved attachments and links;
- target scope and any explicitly authorized sub-audience;
- issuer and approval attribution.

Use secure attachment validation and protected access. Sensitive or restricted circulars must support narrower role-based audiences rather than defaulting to all members. Public visibility and internal staff visibility are separate settings.

## 8. Member experience

Every eligible RESA member should:
- see in-scope circulars in the institutional communications lane, independent of social-follow relationships;
- find all active and historical circulars in “Circulares oficiais”;
- see the issuing organization, publication date, priority and whether acknowledgement is required;
- open attachments through authorized secure access;
- acknowledge a circular when required;
- receive a clear indication when a circular has been amended or withdrawn.

Members with several church/department associations must not receive uncontrolled duplicates. Deduplicate by canonical circular ID while preserving the explanation of why it applies to their organizational context.

## 9. Security, privacy and access boundaries

- Audience resolution must be server-side and based on verified active institutional membership and canonical hierarchy.
- A member's selection of a church or a RESA profile name is not proof of membership.
- Do not expose private membership records or recipient lists to other members.
- Issuers may see aggregate delivery and acknowledgement metrics for their authorized scope; access to named recipient status must be separately permissioned and purpose-limited.
- Use row-level and API authorization tests across church, district, Mission, Union, Division and General Conference boundaries.
- Keep institutional circular access separate from staff backoffice permissions. Receiving a circular does not grant ZION administrative access.
- Audit publication, approval, audience resolution, delivery, read, acknowledgement, amendment, withdrawal and restricted attachment access.

## 10. Acceptance tests

A release is not complete until tests prove:
1. A local church circular is visible to eligible members of that church and not to another church with the same name.
2. A Mission circular appears on all subordinate church pages and in the RESA institutional lane of every eligible member under that Mission.
3. Members under another Mission do not receive the circular unless explicitly included by an authorized scope.
4. A Union or higher-level circular resolves only the authorized descendants in the canonical hierarchy.
5. Delivery is durable across worker restarts, retries and temporary provider failures, without duplicate inbox items.
6. A member can find the circular after refresh, logout/login and device change.
7. Social ranking, follows, engagement and algorithmic feed ranking cannot suppress an in-scope circular.
8. Read and acknowledgement states are distinct and auditable.
9. Unauthorized actors cannot publish at a higher organizational scope by changing a request payload.
10. Audience counts reconcile to authoritative membership and hierarchy data, and failed deliveries are visible to authorized operators.
11. Members without an active reachable RESA account are reported as not digitally reachable rather than counted as delivered.
12. Restricted circulars and attachments cannot be opened outside their authorized audience.

## 11. Implementation discipline

Inspect existing RESA feed, notifications, organization hierarchy, memberships, permissions, audit and background-job infrastructure before adding components. Reuse canonical organization and notification systems. Do not create a parallel social feed, identity store, organization tree or notification engine.

Deliver as a complete vertical capability: database persistence, backend publication and audience resolution, durable delivery worker, authorization, member UI, institutional page UI, notification integration, audit, tests, monitoring and operational reconciliation. No frontend-only simulation or placeholder delivery counts.

**Core product rule:** when an authorized Mission issues a circular to its Mission-wide audience, the system must make that circular available to every eligible member in that Mission's verified institutional scope, regardless of whether they follow the Mission page or interact frequently with RESA.
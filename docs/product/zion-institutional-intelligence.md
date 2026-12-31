# ZION Institutional Intelligence & Decision Support

**Status:** Product/architecture specification — proposed, not a production capability claim.  
**Scope:** Institutional reporting, analytics, forecasting and decision support for authorized church leadership.

## 1. Product direction

ZION Reports must evolve from static report exports into an Institutional Intelligence Centre: a governed decision-support capability that helps authorized leaders understand the current state of their organization, explain material changes, detect operational risks, compare periods and evaluate possible actions.

The product must feel modern and high-end, but visual sophistication must never imply analytical certainty that the underlying data does not support.

## 2. Core experience

The Reports area should provide a unified workspace with:

1. **Executive Overview** — organization-level indicators, period comparisons, material changes, open risks and actions requiring attention.
2. **Membership Intelligence** — membership movement, additions, transfers, removals, status changes, age/cohort distributions where lawful and available, and data-quality exceptions.
3. **Church & Department Performance** — activity completion, reporting timeliness, participation and departmental operational indicators, using formally approved definitions.
4. **Finance & Stewardship** — authorized financial summaries, budget versus actual, variance analysis, cash-flow trends and exception alerts. Access must be strictly segregated from general reporting.
5. **Pastoral & Spiritual Activity** — aggregate participation and program activity only where appropriate; never turn sensitive pastoral or personal information into leaderboards or individual risk scores.
6. **Youth & Community** — aggregate participation, program coverage and safeguarding-aware operational indicators.
7. **Governance & Compliance** — pending approvals, overdue reports, audit events, missing records and policy exceptions.
8. **Forecasts & Scenarios** — transparent projections based on sufficient historical data, with assumptions, ranges and confidence indicators.
9. **Decision Briefs** — concise, traceable summaries that explain what changed, why it matters, what evidence supports the finding and which actions may be considered.
10. **Report Builder & Exports** — role-scoped filters, saved views, scheduled delivery where authorized, and export to PDF/XLSX/CSV with source and generation metadata.

## 3. Decision-support workflow

Every insight follows the same evidence chain:

**Observe → Explain → Assess → Recommend → Assign → Review**

- Observe: show a measured value and its comparison baseline.
- Explain: identify the source records and the calculation.
- Assess: state impact, urgency and uncertainty.
- Recommend: offer options, not autonomous institutional decisions.
- Assign: allow an authorized leader to assign a follow-up action.
- Review: record the outcome and whether the action improved the indicator.

AI may summarize, classify, explain and draft options. It must not approve budgets, alter membership records, discipline people, make pastoral judgments or take irreversible actions.

## 4. Analytical capabilities

### Descriptive analytics
- Counts, rates, distributions, trends, period-over-period deltas and cohort views.
- Drill-down from Union to the authorized subordinate structure, subject to role and tenant scope.
- Clear denominators, reporting periods, filters and missing-data indicators.

### Diagnostic analytics
- Variance decomposition and contributing factors.
- Data-quality checks, late submissions, duplicates and inconsistent records.
- Explainable drivers with links to authorized source records.

### Predictive analytics
- Forecasts only when data volume, quality and history meet a documented minimum.
- Forecast intervals, back-testing results, model version, training window and assumptions.
- Explicit labels for low-confidence or insufficient-data situations.
- No unsupported forecasts for small churches or sparse cohorts; show “insufficient evidence” instead.

### Prescriptive decision support
- Options with expected benefits, costs, risks, constraints and evidence.
- Scenario comparisons (conservative / baseline / optimistic) where defensible.
- Human approval required for all institutional actions.

## 5. Futuristic user experience

The interface should use a premium command-centre design, responsive on mobile and desktop:

- Executive signal strip: key indicators, trend direction and status.
- Interactive time-series and comparison charts with accessible data tables.
- Organization hierarchy navigator with permission-aware drill-down.
- Insight cards with evidence, confidence and “why this matters”.
- Risk and exception queue with severity, owner and due date.
- Scenario studio for changing assumptions without changing source data.
- Decision brief view suitable for leadership meetings.
- Exportable board-ready reports with consistent branding and methodology notes.

Avoid decorative dashboards, excessive animation, unexplained scores and charts that cannot be traced to source data.

## 6. Data governance, security and privacy

- Supabase/PostgreSQL remains the source of truth; NestJS owns domain aggregation and authorization-aware orchestration; Next.js owns presentation.
- Enforce organization scope and role permissions server-side and in database policies. Hiding a chart in the UI is not authorization.
- Apply least privilege, financial segregation, audit logging and purpose limitation.
- Use aggregate reporting by default. Individual-level drill-down requires a legitimate purpose and explicit permission.
- Do not expose pastoral notes, counselling records, safeguarding details, health data or other sensitive personal information in general dashboards or AI prompts.
- Respect retention, correction, export and deletion rules established by the Church and applicable law.
- Every report records generation time, data-through timestamp, filters, organization scope, calculation version and requesting actor.
- AI providers, if any, must be reviewed for data processing, retention, residency, security and contractual terms before sensitive data is sent. Default to deterministic, in-platform analytics.

## 7. Metric registry

No KPI should be invented ad hoc. Establish a governed metric registry containing:
- stable metric identifier and approved name;
- business definition and formula;
- numerator, denominator and exclusions;
- source tables/events and freshness expectation;
- permitted organizational levels and roles;
- owner and approval status;
- known limitations and version history.

The Union must approve ecclesiastical definitions and reporting semantics before rollout.

## 8. Technical architecture

Recommended modular boundaries:

- reporting — report catalogue, filters, saved views and exports.
- analytics — deterministic aggregations, metric registry and time-series.
- insights — anomaly detection, evidence bundles and explainable narratives.
- forecasting — versioned models, evaluation, confidence intervals and scenario calculations.
- decision-log — recommendations, assignments, approvals and outcome tracking.

These are proposed boundaries, not a claim that these modules already exist. They should be introduced incrementally into the current modular monolith, reusing existing identity, organizations, finance, HR/payroll, spiritual, governance and audit domains.

Use read-optimized views/materialized aggregates where justified, with refresh status and lineage. Do not create a separate analytics database until measured workload or isolation needs justify it.

## 9. Quality and acceptance criteria

A capability is not complete until:
- every displayed metric has a documented formula, owner and source;
- role and organization isolation are tested with users from different churches and organizational levels;
- financial and sensitive domains pass negative authorization tests;
- aggregates reconcile to source records for defined test periods;
- empty, stale, incomplete and contradictory data are clearly represented;
- forecasts pass back-testing and display uncertainty, or are withheld;
- AI summaries cite the exact metric/evidence IDs used and never invent missing values;
- exports preserve filters, scope, generation timestamp and methodology;
- mobile, desktop, accessibility, performance and failure states are tested;
- audit events record access to restricted reports and sensitive exports.

## 10. Delivery sequence

**Phase A — Evidence foundation**
Metric registry, report inventory, authorization matrix, source lineage, reconciliation tests and data-quality indicators.

**Phase B — Executive Intelligence**
Executive overview, membership and department aggregates, comparison charts, exceptions and board-ready exports.

**Phase C — Diagnostic Insights**
Variance explanations, anomaly detection, evidence-linked insight cards and action tracking.

**Phase D — Forecasts & Scenarios**
Only after sufficient clean history exists; model evaluation, intervals, assumptions and scenario studio.

**Phase E — AI Decision Briefs**
Evidence-grounded natural-language summaries, options and meeting briefs with human review.

## 11. Institutional validation required

Before enabling Union-wide reporting, obtain formal agreement on:
- organizational hierarchy and data ownership;
- metric definitions and denominators;
- access matrix for Union, Mission/Association, local church and departments;
- financial and HR confidentiality;
- pastoral and safeguarding exclusions;
- reporting calendar, retention and audit requirements;
- pilot scope, success measures and governance owner.

## 12. Product promise

ZION should help leaders make better-informed decisions, not make decisions on their behalf. The system's credibility comes from traceable evidence, transparent methodology, privacy protection and disciplined uncertainty—not from futuristic graphics or unsupported AI claims.


## 13. Enterprise product and delivery standard

This product is not to be delivered as a sequence of disconnected micro-features, cosmetic increments or demo-only screens. Work is organized into complete, outcome-based vertical capability blocks. Each block includes, as applicable, domain model, APIs, persistence, authorization, auditability, responsive UI, interaction design, observability, automated tests, documentation and deployment readiness.

A block is accepted only when its end-to-end user journey works against real authorized data, failure states are handled, security boundaries are tested, accessibility and responsive behavior are checked, and the change is integrated into the mainline with passing CI. No placeholder data, fake AI insights, static mock dashboards or hidden unfinished flows may be represented as production functionality.

### Experience standard

- Premium, clean, precise, modern enterprise interface; information hierarchy before decoration.
- Fast, predictable interactions with progressive disclosure rather than crowded dashboards.
- Consistent design system, keyboard accessibility, screen-reader semantics and responsive behavior across mobile, tablet and desktop.
- Data visualizations must be legible, interactive where useful, exportable and accompanied by accessible tabular equivalents.
- Loading, empty, stale, partial, permission-denied, error and offline states are first-class UX states.
- Avoid gratuitous motion, noisy gradients, excessive cards, gamified institutional scores and visual effects that reduce trust.

### Complete capability blocks

1. **Institutional Data & Governance Foundation** — metric registry, source lineage, organization hierarchy, access matrix, audit, data quality and reconciliation.
2. **Executive Intelligence Workspace** — executive overview, role-aware navigation, period comparisons, drill-down, saved views and board-ready export.
3. **Operational Intelligence Suite** — membership, church, department, governance and authorized finance analytics, each with approved definitions and evidence.
4. **Insight & Action Management** — explainable variance/anomaly insights, evidence bundles, assignments, decisions and outcome tracking.
5. **Forecast & Scenario Studio** — validated forecasting, back-testing, confidence intervals, assumptions and scenario comparison.
6. **AI Decision Briefing** — evidence-grounded summaries and options, source references, human review and audit trail.

These are substantial product capability blocks, not promises that each already exists. They should be sequenced by dependency and delivered as complete vertical outcomes. Shared foundations must be built once and reused; avoid parallel one-off implementations.

### Release gate

Production-ready means more than a successful build: verified data correctness, role and tenant isolation, sensitive-data controls, automated regression coverage, performance budgets, operational monitoring, backup/recovery expectations, documented ownership and successful production smoke tests. Any unmet release gate must be explicitly disclosed; do not label the block production-ready until evidence exists.


## 14. Existing implementation audit (main branch snapshot reviewed 2026-11-23)

This section records concrete existing code so the implementation plan reuses current capabilities rather than creating a parallel dashboard.

### Existing user interfaces
- `apps/web/app/reports/page.tsx`: operational organization report. It selects an organization and reads `/v1/ministries/organization/:organizationId` and `/v1/youth/activities/organization/:organizationId/report`. It derives ministry/program/leader/report counts and youth operational totals from those responses, refreshes while the page is open, and supports browser print-to-PDF. It does not currently provide cross-period analytics, metric lineage, forecasting, evidence-linked diagnostic insights or a decision log.
- `apps/web/app/reports/layout.tsx`: route-level role gate currently allows `organization_owner` and `organization_admin`. Union and other institutional roles must be mapped explicitly and tested before this can become the Union executive workspace.
- `apps/web/app/analytics/page.tsx`: separate lightweight product-usage page calling `/v1/platform/analytics/summary`. Its own page text describes events and usage for the current account; it is not institutional analytics and must not be repurposed as a Union dashboard.
- `apps/web/components/organization/OrganizationSelector.tsx`: existing organization selector backed by `/v1/organizations`; reuse only after confirming server-side scope and authorized hierarchy semantics.

### Existing API and data foundations
- `apps/api/src/platform/platform.controller.ts` and `platform.service.ts`: platform event ingestion and product analytics endpoints exist. `analyticsSummary` filters `zion_analytics_events` by the authenticated actor's user ID and returns counts from a bounded recent event list. This is account-level product telemetry, not church membership, finance or department KPIs.
- `supabase/migrations/20261002_platform_runtime.sql`: `zion_analytics_events` is RLS-enabled with insert/select policies scoped to `actor_user_id = auth.uid()`. This is correct for personal event telemetry but cannot safely serve institutional reporting as-is.
- `apps/api/src/organizations/application/organizations.service.ts`: organization list, hierarchy, institutional listing and membership reads already exist. The hierarchy function is authorization-sensitive and must be reviewed for upward/downward visibility before leadership drill-down is exposed.
- Existing domain modules include Spiritual/Ministry, Youth, Finance, HR/Payroll, Governance, Audit and Identity. These remain the source domains; analytics must not duplicate their transactional records.
- `apps/api/src/finance/finance.service.ts` contains financial account and journal operations. Financial analytics must be exposed through finance-specific authorization and must not inherit generic report permissions.

### Confirmed gaps and architectural implications
1. Current Reports UI is an operational summary for a selected organization, not an institutional intelligence centre.
2. Current Analytics UI is actor-scoped product telemetry, not institutional analytics. Do not broaden its RLS policy or reuse it for church-level insights.
3. The current Reports route gate only names local organization owner/admin roles. A separate explicit institutional permission matrix is required for Union, Mission/Association, Conference and local church roles.
4. A new metric registry and analytics read model are required. Metric definitions must identify source domain, organization scope, reporting period, formula, numerator/denominator, freshness, data-quality state and access policy.
5. First release should aggregate only non-sensitive operational data already represented by stable domain records. Finance remains a separately authorized capability. Pastoral counselling, safeguarding and sensitive personal data are excluded from general intelligence and AI summaries.
6. Before implementation, inspect the exact policies and query contracts for ministry, youth, organization membership and finance tables; validate hierarchy semantics and cross-organization negative tests. Do not infer access from frontend selector contents.

### First complete engineering block — Executive Intelligence Foundation
The first implementation block is not a visual-only dashboard. It comprises:
- a governed metric registry and definitions;
- an organization-scoped reporting API with explicit institutional authorization;
- deterministic aggregate queries over existing source domains;
- data freshness, completeness and lineage metadata;
- a responsive Executive Intelligence workspace reusing the design system;
- comparison periods only where timestamped source data supports them;
- source-level reconciliation and cross-tenant authorization tests;
- accessible chart and table equivalents, plus export metadata;
- CI, operational logging and production release evidence.

No predictive model or AI-generated recommendation should be enabled until this evidence foundation is complete and the underlying historical data passes quality checks.


### Additional authorization finding

- `apps/web/lib/auth/require-role.ts` implements a route gate that checks whether the authenticated user has any one of the supplied role keys across their active memberships. It does not itself bind the role to the organization selected in the report. It must not be treated as the complete authorization boundary for institutional analytics.
- `zion_get_organization_hierarchy(uuid)` in `supabase/migrations/20261106220312_institutional_organization_hierarchy.sql` validates active membership in the exact requested organization (or organization creator / verified global administrator) and returns the selected organization plus its ancestors. It is not a Union-to-descendant-organization reporting scope function.
- `zion_list_institutional_organizations()` is currently restricted to verified global administrators. It is not a safe substitute for an institutional manager's scoped descendant list.
- Consequently, the first institutional reporting API must resolve and enforce the actor's authorized organization scope server-side. A Union-level user must not gain visibility into all subordinate organizations merely by selecting an organization ID or by holding a role key on another membership. The authorization model must distinguish view-own-organization, view-descendant-aggregates, and access-to-identifiable-records, with finance and HR permissions separate.


### Source-domain and hierarchy authorization audit — 2026-11-23

The first candidate source domains have now been inspected at service, API and migration level.

#### Organization hierarchy semantics
- `private.has_org_permission_in_hierarchy(target_org, permission_key)` in `20261007154500_hierarchical_hr_finance_access.sql` walks from the target organization upward through its ancestors, then checks active memberships and role permissions on that ancestor chain. This supports a Union-level permission being evaluated against a descendant organization, provided the permission exists on the Union membership.
- This helper is not a general-purpose user-to-organization tree listing API. It answers one permission question for one target organization.
- `zion_get_organization_hierarchy` remains an exact-membership/creator/global-admin function returning the selected organization and ancestors; it does not enumerate descendant organizations.
- The institutional intelligence API therefore needs a server-side scope resolver that enumerates only descendant organizations for which the actor has a defined reporting permission, and must still apply the appropriate aggregate/identifiable-data policy.

#### Ministry source domain
- `ministries`, `ministry_programs`, `ministry_members`, `ministry_reports` and `ministry_leaders` are persisted with organization/ministry relationships.
- Current read RLS for ministries, programs and reports uses `private.is_org_member(organization_id)` (or its ministry join), which is exact-organization membership, not the hierarchy permission helper.
- The current ministry directory hydrates each ministry through multiple reads (organization, leaders, programs, reports and members). This is adequate for an operational page but not an efficient institution-wide aggregation path.
- The current read policy for `ministry_reports` allows an organization member to read report rows in their own organization. Executive intelligence should consume only approved, privacy-reviewed aggregate facts by default; it must not expose report content or individual submissions to broader institutional scopes.

#### Youth source domain
- `youth_ministry_operational_report(uuid)` is a database-side aggregate and is explicitly `SECURITY INVOKER`, which is the correct default for respecting caller RLS.
- However, the function currently checks `private.has_org_permission(p_organization_id, 'membership.read')` or `organization.manage`, both exact-organization permissions. It does not use `private.has_org_permission_in_hierarchy`.
- As a result, the existing youth report function does not currently support an authorized Union/Mission-level actor requesting a subordinate church's report solely through a hierarchy permission. The existing operational Reports page and youth endpoint should not be presented as a complete institutional roll-up.
- The youth aggregate contains counts for clubs, active members, activities, progression, investitures and attendance. It should be extended only through a reviewed, hierarchy-aware aggregate contract; do not change it to `SECURITY DEFINER` or bypass RLS as a shortcut.

#### Executive Intelligence implementation contract
1. Create a dedicated server-side organization-scope resolver, with explicit permissions for self-organization aggregate, descendant aggregate, and identifiable detail. No client-supplied organization ID is trusted without a server authorization check.
2. Build a read-only aggregate layer over ministry and youth source domains. Do not fetch entire member or report row sets into the API process and count them in memory.
3. Keep the aggregate response free of names, user IDs, notes, report bodies, pastoral data and other individual-level attributes.
4. Return metric definitions, source domain, source timestamp/freshness, reporting window, calculation version and data-quality/completeness state alongside each value.
5. Preserve `SECURITY INVOKER`/RLS protections. If a new RPC is required, explicitly grant only authenticated execution, validate hierarchy permission inside the function, and add negative tests for unrelated organizations and roles.
6. Do not widen existing ministry/youth RLS policies globally to make dashboards work. The reporting capability must have a separate, narrow aggregate contract.
7. Compare only periods for which source records contain reliable timestamps. The current ministry program table has `created_at` but no `updated_at`; ministry report submissions have `submitted_at`; youth activity tables have event timestamps. Metric definitions must reflect those differences instead of implying complete historical coverage.


## 15. Authoritative church appointment and delegated permissions model

This section is an explicit product and authorization requirement. It supersedes any ambiguous interpretation of pastor self-registration or self-authorization.

### 15.1 Appointment authority

- A pastor's appointment/authorization to serve a specific local church is granted by the competent Mission/Association authority (or a formally delegated approver whose delegation is active and auditable).
- A pastor cannot approve their own appointment, create their own institutional authority, or gain church-wide permissions merely by selecting "pastor" during registration.
- The Mission/Association records the appointment against the pastor's institutional ZION identity and the exact local church, including effective date, status, authorizing actor, evidence/reference and any end/revocation date.
- The appointment is scope-bound. Authorization for Church A grants no authority over Church B or any other organization.
- Changes, suspension, expiry and revocation must take effect server-side and be recorded in an immutable audit history.

### 15.2 Delegation inside the local church

After the Mission/Association has authorized the pastor for the specific church:

- The pastor may assign approved church-level roles and permissions to the church secretary, departmental leaders and other eligible officers, within the pastor's own delegated authority.
- The pastor may delegate operational administration to a secretary (for example, report coordination, record maintenance and submission tracking) without automatically granting pastoral, financial, membership-approval or other restricted powers.
- A secretary may further manage work only where an explicit permission permits it. Delegation cannot exceed the delegator's own scope or permissions.
- Department leaders receive access only to their assigned department, its permitted records and its reporting tasks.
- Sensitive domains (including finance, HR/payroll, safeguarding and pastoral/counselling information) require separate explicit permissions and must never be implied by a generic secretary or pastor role.
- Every grant must identify the grantor, grantee, organization, role/permission set, start/end dates and reason; every change and revocation is audited.

### 15.3 Multiple roles held by one person

A single institutional user may hold several concurrent roles in the same church (for example, elder plus responsibilities in multiple departments). The user keeps one ZION institutional account. Roles are represented as separate, scope-bound assignments and their effective permissions are calculated as the authorized union of those assignments, subject to explicit denials and sensitive-domain segregation. The interface should show the user's active role/context and allow switching context when necessary. Multiple roles must not create duplicate accounts or bypass least privilege.

### 15.4 Mandatory authorization tests

Before release, tests must prove:
- Mission-authorized appointment succeeds for the intended pastor and exact church.
- A pastor cannot appoint themselves or another pastor to a church unless separately delegated that Mission-level authority.
- A pastor can grant only roles/permissions allowed by policy for their church.
- A secretary cannot grant permissions they do not possess or access another church.
- Department leaders cannot read or modify another department's restricted records.
- A role in one church cannot authorize access to another church.
- Revoked, expired or suspended appointments and grants stop authorizing requests immediately.
- Every approval, grant, change and revocation is auditable.
- Finance, HR/payroll, safeguarding and pastoral confidential data remain separately protected.

## 16. Reports: simple collection, mobile capture and verified document intake

Reports must be easy to understand and easy to submit, including for church officers who hold multiple roles. The experience must work well on a mobile phone, not assume a desktop workflow.

### 16.1 One clear reporting workspace

- Present a simple "My reports and tasks" view showing what is due, what is submitted, what needs correction, what is approved and what is overdue.
- Organize the workspace by the user's authorized church, department and active role assignments. Do not force a user with several roles to create separate accounts or search through unrelated departments.
- Provide a guided submission flow: choose reporting period, confirm department/role, enter or capture evidence, review extracted information, validate and submit.
- Use plain labels, short instructions, sensible defaults, visible progress and clear confirmation/error messages.
- Support draft save, resume, correction requests, submission history and receipt/confirmation.
- Show only report templates the user is authorized and expected to complete. Do not silently route a report to a department based only on an unverified image.

### 16.2 Camera capture and OCR-assisted intake

- On mobile, allow the user to open the camera directly or select an existing image/PDF. Capture should support retake, crop, rotate and quality checks for blur, glare, framing and legibility.
- Quarantine and validate uploads: enforce file type/size limits, ownership and malware scanning before processing or storage in a trusted location.
- Use OCR/document parsing to extract text and candidate fields such as reporting period, church, department, totals, dates, names or reference numbers only where the selected report template defines those fields.
- OCR output is a draft extraction, not an authoritative record. Display the source image beside the extracted fields and highlight uncertain or unreadable values.
- Ask the submitter to confirm or correct extracted fields before saving/submitting. Preserve the original file and record extraction engine/version, confidence, corrections, actor and timestamps.
- Never infer attendance, membership status, giving, consent, approval or outcomes solely from a photograph. Require the relevant structured fields and authorized validation.
- Do not send sensitive church, finance, HR, safeguarding or pastoral documents to an external AI/OCR provider unless that provider and data flow have been explicitly approved for the relevant data class. Prefer an approved, privacy-preserving processing path.

### 16.3 Correct department routing for multi-role officers

- A person holding multiple roles must be able to choose the report context (church, department, role and reporting period) from their actual active assignments.
- The system may suggest a department based on the user's active assignment and document content, but the suggestion must be visibly labelled and confirmed by the user before submission.
- If OCR identifies conflicting departments, periods or organizations, stop automatic routing and request clarification.
- A user must not be able to submit into an organization or department outside their active authorization, even if the image contains that organization's name.
- Reports should be stored once under the correct canonical organization/department/reporting period, with links to the submitter's role assignment and source evidence; avoid duplicate copies created merely because the submitter holds multiple roles.

### 16.4 Review and reporting lifecycle

Use explicit, auditable states appropriate to each report type, such as DRAFT, PROCESSING, NEEDS_REVIEW, SUBMITTED, RETURNED_FOR_CORRECTION, APPROVED and REJECTED. Submission, review and approval authority must be defined per report type and organization level; OCR must never approve a report. Record who submitted, who reviewed, who approved or returned it, when, and the reason.

### 16.5 Acceptance criteria

A complete release must demonstrate:
- Camera capture and upload work on supported Android and iOS mobile browsers/devices, including low-bandwidth and retry behavior.
- OCR handles supported document types and languages declared by the product; unsupported or low-confidence documents fall back to manual entry without data loss.
- Extracted fields can be corrected and traced to the original evidence.
- A multi-role officer can select the correct assignment and submit distinct reports to the correct departments with one account.
- Cross-church and cross-department negative authorization tests pass at API and database layers.
- Report totals and extracted fields reconcile with the confirmed submission.
- Mobile accessibility, upload progress, empty/error/offline states and clear confirmation are tested.
- No OCR result is treated as an approval or final fact before human confirmation.


## 17. RESA-to-ZION member service directory and departmental service portals

This requirement establishes a member-facing institutional service layer inside RESA. A church member must not need an institutional officer account, nor must they know the internal ZION administration structure, to request ordinary church services. RESA is the member's accessible front door; ZION remains the authoritative institutional workflow and record system.

### 17.1 Discoverable institutional directory

- RESA must expose a clearly discoverable **Church & Departments** directory, scoped to the member's selected/verified local church and its public institutional structure.
- The directory presents the church administration/secretariat and its departments as persistent, identifiable institutional pages, not temporary chat threads or hidden admin screens.
- Department pages may include Secretariat, Sabbath School, Youth Ministry, Personal Ministries, Family, Communication, Stewardship and other departments enabled for that church and denomination.
- Youth Ministry may expose its authorized clubs and programmes (for example, Pathfinder, Adventurer and other locally configured clubs) as child pages or service sections.
- Each page has a consistent institutional identity: department name, church, purpose, public contact channel, responsible office/leader where publication is authorized, service catalogue, announcements, opening/response expectations and a clear request action.
- Pages are visible according to publication status and privacy rules. A department that has not been configured or published must not appear as if it is staffed or operational. Do not fabricate leaders, contact details, schedules or services.
- The member can browse these pages without receiving the department's internal management permissions. Public visibility and operational access are separate permission classes.

### 17.2 Service catalogue and member requests

A member entering a department page sees only the services that department has enabled. Secretariat services may include, subject to church policy and approved templates:
- request a letter of recommendation;
- request a transfer of membership / membership transfer documentation;
- request a membership confirmation or other authorized certificate;
- request baptism information or initiate a baptism preparation request;
- request a Bible study or pastoral contact;
- request correction of their own member information, where identity verification and policy allow;
- ask a question or request an appointment.

Other departments can publish their own relevant services. For example, Sabbath School may expose class/programme information and participation requests; Youth Ministry may expose club enrolment or programme enquiries; Personal Ministries may expose Bible-study and outreach requests. Service availability is configured by authorized church administrators and department owners, not hardcoded as universally available.

Every service has a defined intake form, required information, eligibility rules, attachments if needed, receiving office, workflow, expected response guidance and privacy classification. Keep forms short and mobile-first. Collect only information required to process the request.

### 17.3 Request journey and persistent status

- A member can start a request from the relevant RESA department page or from the RESA assistant. Both entry points must call the same canonical ZION service-request workflow and create the same type of record; they must not create parallel queues.
- Before submission, show the church and department receiving the request, the service selected, required information and any applicable policy notice.
- On submission, create a unique request reference and show confirmation.
- The member can return to a persistent **My Requests** area in RESA to see status, timeline, messages, missing information, requested corrections and final outcome.
- Supported lifecycle states should be configurable by service, with a sensible baseline such as DRAFT, SUBMITTED, RECEIVED, IN_REVIEW, NEEDS_INFORMATION, APPROVED, READY_FOR_COLLECTION, COMPLETED, DECLINED and CANCELLED. Do not imply approval merely because a request was received.
- Notify the member when a meaningful status change or response occurs, using enabled channels and consent/preferences. Avoid exposing sensitive request details in push or email previews.
- Staff can ask for additional information through the request thread. Member replies and attachments remain linked to the same request and audit history.
- If the member is not authenticated, they must sign in or create a RESA account before submitting a personal request. Public service information can remain browseable without login where the church permits.

### 17.4 Independent identities and verified membership

- RESA and ZION remain separate authentication identities and security contexts. The member uses their RESA account to access the public/member experience; authorized staff use their ZION institutional account for internal processing.
- To access personal membership services, the member must complete an explicit, secure association between their RESA identity and the relevant church membership record / institutional identity. This association requires an approved verification process; matching names, phone numbers or photos alone is insufficient.
- The member may browse public department pages and submit general enquiries without claiming a verified membership record. Requests requiring member-specific records, transfer processing or certificates must be held for identity/membership verification before staff disclose or modify records.
- A consented identity association must be revocable where policy and legal retention obligations permit. Revocation must stop future cross-system access without deleting institutional records that the church is required to retain.
- Do not expose the member's private RESA posts, messages, social graph or unrelated profile activity to ZION staff as a side effect of this integration.

### 17.5 Staff workspace and least-privilege processing

- Requests enter the correct ZION church/department queue based on the published service configuration and selected church, not on a client-supplied arbitrary destination.
- Secretariat staff see only requests assigned to the secretariat and the minimum member information required for the task.
- Department leaders see only their department's requests and permitted fields. They do not gain access to secretariat membership records or other departments' requests.
- The pastor's appointment and delegated permission model in Section 15 governs church-level grants. A pastor or secretary does not automatically gain finance, HR, safeguarding, counselling or other sensitive access through request handling.
- A service may require approval by a pastor, clerk/secretary, Mission or other competent authority. The workflow must encode the actual authority matrix for that service; staff must not approve requests outside their delegated scope.
- All views of restricted records, assignments, messages, decisions, document generation, downloads and status changes must be auditable.
- Staff must not be able to search all RESA users or inspect unrelated personal activity through the request console.

### 17.6 Document generation and controlled release

- For approved services such as recommendation letters or membership documents, ZION generates the document from approved templates and verified source records.
- Generated documents carry a unique reference, issuer, issue date, relevant verification mechanism and audit trail. Where policy requires a signature or external approval, the document remains pending until that step is completed.
- A request for a letter is not itself authorization to issue one. Staff must verify identity, membership standing, purpose and required approvals according to church policy.
- Transfer requests must follow the church's defined receiving/sending organization workflow and must never silently change membership status or move a member based solely on a RESA request.
- Documents are released only to the verified requester or another explicitly authorized recipient through a protected download/delivery path. Avoid public URLs and guessable identifiers.

### 17.7 Uniformity and persistence across RESA and ZION

- Use one shared service catalogue model, one canonical request ID, one workflow engine and one audit history across the RESA member page, RESA assistant and ZION staff workspace.
- Department pages share a consistent design system and navigation pattern while allowing department-specific content and service configuration.
- Service definitions, visibility, receiving organization, assigned department, responsible roles, required fields, document templates, approval rules and notification settings are persisted in the database and managed through authorized ZION configuration—not hardcoded only in the frontend.
- The UI must reflect server state after refresh, sign-in on another device and staff reassignment. Drafts and submitted requests must not disappear because a page is closed or a device changes.
- Enforce idempotent submission, duplicate-request warnings where appropriate, safe retries, attachment validation, rate limiting and abuse protection.
- Keep a versioned service configuration snapshot on each request so later changes to a catalogue do not rewrite the historical meaning or routing of existing requests.

### 17.8 Acceptance and security tests

A complete release must prove:
- A RESA member can discover and open published department pages for their church without receiving ZION staff permissions.
- A member can submit an enabled service request from a department page and from the assistant, with both paths reaching the same canonical workflow.
- The member can view only their own requests and permitted public service information.
- A member cannot view another member's requests, documents, membership details or staff notes by changing an ID or URL.
- An unverified RESA user cannot obtain membership-specific information or documents.
- Secretariat, pastor and department staff see only requests within their active organization, department, appointment and delegated permissions.
- Cross-church, cross-department and cross-role access attempts are denied at API and database layers.
- Service configuration, workflow transitions, document issuance and access to restricted information are audited.
- Requests, attachments, messages and status survive refresh, logout/login and device changes.
- The same request cannot be duplicated by retries or by submitting from both the assistant and department page.
- All published service pages and request journeys are responsive, accessible, localized and usable on low-bandwidth mobile connections.

### 17.9 Product outcome

RESA becomes the simple, welcoming member-facing front door to church services. ZION becomes the controlled institutional operating system that receives, verifies, routes, processes and audits those requests. Members can approach the Secretariat or a department directly, while church officers retain clear boundaries, proper authority and a persistent record of every action.


## 18. RESA member-to-church discovery, verified association and unified delivery programme

This section consolidates the member-facing church service experience and defines the delivery blocks. It extends Sections 15–17 and must be implemented as one coherent member-to-institution workflow, reusing existing RESA, Identity, Organizations, Notifications, Media, Audit and institutional domain capabilities.

### 18.1 Member entry and church selection

- A RESA member can open the institutional **Secretariat** directory without first navigating the ZION administrative workspace.
- The member selects the church where they want to request a service. The church selector must search only active, published local churches and show enough public identifying information to distinguish similarly named churches (territory/municipality and parent Mission/Conference where available).
- If the member already has a verified church association, RESA may suggest that church as the default. The member can still choose another church for a general enquiry or request where policy permits.
- A selected church is a request context, not proof of membership. Selecting a church must never silently create a verified membership, grant access to private records or authorize a transfer.
- The system must persist the selected church context on the request, and may persist a member's preferred church separately from verified membership. These are distinct data concepts and must not be conflated.

### 18.2 Verified member association and reuse

- If the member is already linked to a verified church membership record, the system should recognize the association and reuse it for eligible services after checking that it remains active and valid.
- If no verified association exists, the member may request association with the selected church. The system should collect only the minimum identifiers needed to locate the candidate institutional record and perform verification.
- Candidate matching may use approved identifiers and controlled attributes (for example, a membership/reference number and other church-approved identity evidence). Name, age, phone number, photograph or a fuzzy match alone must not automatically establish identity.
- The matching process must not disclose whether a named third party is a member, nor reveal their membership details to an unverified requester. Use privacy-preserving responses and rate limits to prevent enumeration.
- Where a unique, high-confidence candidate exists, the system still follows the church's approved verification policy before activating the link. Where records are ambiguous, missing or conflicting, route to authorized Secretariat review.
- Once approved, persist a verified association between the RESA identity and the canonical ZION member record / church membership. Record verification method, reviewer or trusted source, timestamp, status and audit history.
- Reuse the association on future requests while it remains valid. Re-check status for sensitive services and after membership transfer, suspension, correction or revocation.
- A member may have more than one legitimate church relationship over time, but each association must have its own organization, status, effective period and provenance. Never overwrite transfer history.
- A member may submit a general enquiry without verified membership. Membership-specific letters, certificates, transfers and record changes require the relevant verification and approvals.

### 18.3 Church Secretariat landing experience

The Secretariat directory is a member-facing service portal, not the internal secretary backoffice. Its standard page includes:
- church identity and public location/contact details approved for publication;
- short description and service hours/response guidance when configured;
- available services with clear eligibility and required information;
- a visible **Request a service** action;
- public announcements or instructions published by authorized staff;
- a clear distinction between general enquiries and services requiring verified membership.

A member entering the Secretariat page should see services such as recommendation-letter requests, membership transfer enquiries, membership confirmation/certificates, baptism enquiries, personal-data correction requests and appointment/contact requests only where the selected church has enabled them. The catalogue must not imply that every church offers every service.

### 18.4 Multi-department directory

The same page contract and service catalogue model must support:
- Secretariat;
- Sabbath School;
- Youth Ministry and locally enabled clubs/programmes, including Pathfinders/Desbravadores and Adventurers/Aventureiros where configured;
- Personal Ministries;
- Family Ministries;
- Communication;
- Stewardship;
- other officially named departments, ministries and local programmes.

Department, auxiliary organization, club, programme, temporary project and elected office remain distinct catalogue types. The directory must show only structures that the church has actually activated and published. A club or programme is not automatically a department, and the presence of a global catalogue entry does not create a local department.

### 18.5 Canonical service and request model

The implementation should define persistent, versioned entities/contracts for:
- institutional directory entries and publication state;
- church/department service definitions and service version;
- request form schema and data classification;
- service routing and authorized receiving organization/department;
- request record and immutable request reference;
- request messages, attachments and evidence;
- assignment, workflow transitions and approval decisions;
- generated documents and controlled delivery;
- RESA-to-ZION identity association and verification history;
- audit events and notification preferences/delivery state.

Every request stores the selected church, canonical department/service, requester identity, association state at submission, service-configuration version, reporting/processing context, timestamps and audit trail. The server derives the receiving queue from the published service configuration; it never trusts an arbitrary destination supplied by the browser.

### 18.6 Unified member entry points

- The department page, RESA assistant and any future mobile entry point call the same canonical request API and workflow.
- Shared validation, eligibility, identity checks, idempotency, authorization, notifications and audit are implemented once in the backend.
- The UI may tailor the initial question flow to the entry point, but the resulting request schema and workflow remain canonical.
- If a member begins a request in the assistant and later opens the department page, the same request can be resumed where appropriate. Do not create separate assistant-only request records.

### 18.7 Unified delivery plan — complete capability blocks

**Block 1 — Identity, church discovery and verified association**
- Audit existing RESA identity, ZION Identity, church membership, organization search and verification models.
- Define the distinction between preferred/request church context and verified membership association.
- Implement or reuse privacy-preserving church discovery and association request/verification.
- Add server-side authorization, audit, duplicate/conflict handling and cross-church negative tests.
- Acceptance: a member can select a church, request association, complete authorized verification and have the verified link persist and be safely reused. Unverified selection grants no private access.

**Block 2 — Institutional directory and department pages**
- Build the persistent, searchable church and department directory using the official taxonomy and local activation state.
- Create consistent public/member department page templates, with Secretariat as the first complete implementation.
- Support Youth Ministry child pages for configured clubs/programmes.
- Acceptance: pages render real published data, remain stable across sessions/devices and never invent inactive departments, staff or services.

**Block 3 — Configurable service catalogue and member forms**
- Create service definitions, eligibility, required fields, privacy classification, receiving queue and approval configuration in persistent backend data.
- Launch the Secretariat catalogue first: recommendation letter, transfer enquiry/request, membership confirmation/certificate, baptism enquiry and contact/appointment requests, subject to policy and church configuration.
- Acceptance: authorized administrators can configure services; members see only published services; forms validate server-side and work on mobile/low bandwidth.

**Block 4 — Canonical request engine and assistant integration**
- Implement one persistent request lifecycle, messages, attachments, idempotency, routing and state transitions.
- Connect the department page and RESA assistant to the same API.
- Acceptance: both entry points create/resume the same request type, duplicates are safely handled and all state survives refresh and device changes.

**Block 5 — ZION staff processing workspace**
- Implement role- and organization-scoped queues, assignment, review, request-for-information, decision, document generation and controlled release.
- Apply Mission-authorized pastor appointment and bounded church-level delegation from Section 15.
- Acceptance: staff see and process only records in their authorized scope; sensitive service decisions require the configured authority; every action is audited.

**Block 6 — Member request centre and notifications**
- Implement "My Requests", timeline, responses, missing-information prompts, secure documents and notification preferences.
- Acceptance: members see only their own requests, can resume and respond, and receive privacy-safe status notifications.

**Block 7 — RESA institutional evidence and reporting integration**
- Connect explicitly designated institutional RESA events/activities to the ZION evidence pipeline from the earlier requirements.
- Keep platform evidence distinct from an approved institutional report; use authenticated participation and event metadata, never facial recognition or private social-post mining.
- Acceptance: attribution is based on verified identity association and active role/context; evidence is traceable, permissioned and reviewable.

**Block 8 — Security, reliability and production release**
- Complete RLS/API authorization tests, cross-tenant and cross-department negative tests, audit verification, accessibility, localization, upload safety, rate limits, observability, backup/rollback and production smoke tests.
- Acceptance: no release claim until the real end-to-end journeys and all critical security tests pass in the target environment.

### 18.8 Delivery discipline

- Inspect existing code and migrations before adding tables, routes, pages or services. Reuse existing domain models where they already satisfy the contract.
- Deliver each block as a complete vertical slice: database/persistence, API, authorization, UI, audit, tests and operational evidence.
- Do not create a second identity system, second request queue, parallel assistant workflow or duplicate department catalogue.
- Do not implement frontend-only controls for security-sensitive operations.
- Keep RESA and ZION authentication identities separate. A verified, consented association links the relevant member record for a defined purpose; it does not merge credentials or expose private social activity.
- Use real institutional data only. No fabricated churches, leaders, services, memberships, request statuses or analytical results.
- Report implementation, CI, migration and deployment status separately. A specification or successful build is not proof of a working production workflow.


### 18.9 Existing implementation findings — identity and Secretariat baseline

The repository inspection confirms these reusable foundations:
- `apps/web/app/secretariat/page.tsx` is an existing staff-facing Secretariat workspace. It already consumes church-member, baptism and transfer workflows and must remain the internal processing surface; the RESA member portal must be a separate member-facing experience.
- `apps/api/src/organizations/application/church-members.service.ts` and its controller expose organization-scoped staff member operations. The current identity-candidate lookup requires `church.members.manage`; it is not a public member self-service endpoint and must not be exposed as one.
- `church_member_records` stores organization-scoped membership records and includes personal data. Reads must remain protected by organization permissions and RLS.
- `zion_person_identities` provides a global person identity shared by church membership records through `person_identity_id`. This is a reusable identity foundation, but it does not by itself prove that a RESA auth user is linked to that person.
- The existing `find_zion_member_identity_candidates` RPC performs exact name/date-of-birth candidate discovery for authorized staff and records review audit events. It returns candidate information and is deliberately permission-scoped. It is not suitable for public RESA use because it can disclose membership existence and candidate details.
- Existing transfer acceptance can preserve the same global person identity across church membership records. Member-facing transfer requests must integrate with this governed workflow rather than create an alternate transfer mutation.

**Implementation consequence:** Block 1 must first inspect the existing RESA-to-person identity association, if any, and the actual membership RLS policies. Do not create a second global person identity table. If no secure association exists, add a narrow, consented association request/verification flow that returns no third-party candidate details to the requester and requires authorized confirmation before linking. The member's selected/preferred church must remain separate from verified membership.

**Current status:** this is a repository-backed architecture finding, not proof that the new member portal or association workflow is implemented or deployed.

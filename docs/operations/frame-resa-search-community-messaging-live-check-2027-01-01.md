# Frame live catalog reconciliation: RESA search, communities, messaging and spiritual growth

Date: 2027-01-01  
Project: `wwdchvadowqakvrxcnkz`  
Scope: read-only production catalog inspection. No DDL, data mutation, migration-ledger repair, or direct migration execution was performed.

## Executive decision

Keep the current production definitions. Do not replay the archived historical SQL for profile search, community RLS, or messaging/calling convergence: each archived version is weaker than the installed production definition. Frame remains the only production migration executor.

## Verified live state

### RESA profile search

- `public.resa_search_profiles(text, integer)` exists as `SECURITY DEFINER`, with a restricted `pg_catalog, pg_temp` search path.
- Execution is denied to `anon`; granted to `authenticated` and `service_role`.
- The installed function rejects unauthenticated callers, null/short/overlong queries, enforces per-profile visibility through `private.resa_profile_visibility_allowed`, excludes users muted by the viewer, and returns email only for public profiles.
- The visibility helper binds the supplied viewer to `auth.uid()`, blocks both directions of user-block relationships, and applies the configured public/private/friends/friends-of-friends/community visibility rules.
- The archived `20261006200000_harden_resa_search_profiles.sql` has looser query handling and does not enforce the installed mute and visibility helper. Keep the active migration neutralized; do not restore the archived function.

### Community authorization and recursion protection

- `private.resa_is_community_moderator` binds `p_user_id` to `auth.uid()`; it recognises the community creator or an active owner/moderator membership.
- `private.resa_is_community_member` also binds the user argument to `auth.uid()` and requires an active membership.
- Community reads retain active-status filtering and include public communities, creators, moderators and active members.
- Member self-insert is limited to joining a public community; moderator insertion is separately authorised.
- A normal member's self-update is restricted to leaving with role `member`; promotion and other membership changes require moderator authority.
- The archived `20261006204500_fix_resa_community_rls_recursion.sql` uses a moderator helper that does not bind the supplied user ID to the caller and has weaker member-update checks. Keep it neutralized.

### Messaging and calling

- Conversation creation requires `created_by = auth.uid()`.
- Conversation-member insertion requires the caller to be the conversation creator and the inserted user to be someone other than the caller. The archived self-insert alternative would permit users to add themselves to arbitrary conversations.
- Member reads are scoped to self or conversation membership; membership updates/deletes are scoped to self or conversation owner.
- All five required tables are present in `supabase_realtime`: `resa_conversations`, `resa_conversation_members`, `resa_messages`, `resa_calls`, and `resa_call_signals`.
- Ministry insertion still requires `organization.manage` and `created_by = auth.uid()`; the archived convergence policy omits the creator ownership guard. Preserve the live policy.

### Spiritual growth

- `spiritual_devotions` and `spiritual_growth_events` both have RLS enabled with authenticated owner-only SELECT and INSERT policies.
- The installed predicates bind row ownership to `auth.uid()`. The active `20261006202000_harden_spiritual_growth_rls.sql` matches the observed live policy intent. No policy mutation is recommended.

### Zion document search

- `public.search_zion_documents(text, text, integer)` is installed as `SECURITY INVOKER`; execution is denied to `anon` and granted to `authenticated` and `service_role`.
- Its search predicate returns public documents or non-public documents only when an organisation is present and the caller is an active organisation member.
- The `zion_search_documents_read` RLS policy also protects table reads. Keep the function and RLS as complementary controls.

## Migration disposition

| Migration | Disposition |
| --- | --- |
| `20261006200000_harden_resa_search_profiles.sql` | Keep neutralized; archived implementation is weaker than live privacy enforcement. |
| `20261006202000_harden_spiritual_growth_rls.sql` | Retain active; observed owner-only policies align with its intent. |
| `20261006204500_fix_resa_community_rls_recursion.sql` | Keep neutralized; archived helper and update policy weaken caller binding and role-change protections. |
| `20261007094500_harden_search_rpc_privacy.sql` | Retain active; live function is invoker-security and enforces organisation membership for private documents. |
| `20261008210000_resa_messaging_calling_convergence.sql` | Keep neutralized; archived self-insert and ministry insert policies weaken ownership boundaries; Realtime membership already exists. |
| `20261005_resa_production_convergence.sql` | Keep neutralized; current conversation and profile controls are stricter than the historical snapshot. |

## Safety boundary

This inspection was read-only. Do not use `apply_migration`, direct SQL DDL, or migration-ledger repair to reconcile these objects. Any future production change must be additive, reviewed against the live catalogue, and executed only through the Frame production workflow.

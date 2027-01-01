# Auditoria das 42 migrações pendentes — 2027-01-01

Projeto Supabase: `wwdchvadowqakvrxcnkz`  
Branch auditada: `main`  
HEAD verificado: `9e20e192b508a6c8f8b132790aeead01071b2270`

## Estado confirmado

- Migrações locais activas: 216.
- Migrações no ledger remoto: 174.
- Migrações locais ainda não registadas no ledger: 42.
- A comparação foi feita pelos prefixos de versão de 14 dígitos.
- Esta auditoria foi somente de leitura. Nenhum SQL foi aplicado, nenhum dado foi alterado e o ledger não foi reparado.

## Evidência de estruturas já presentes

A consulta ao catálogo PostgreSQL confirmou que já existem:

- `ministries`, `ministry_leaders`, `ministry_programs`, `ministry_members` e `ministry_reports`;
- `spiritual_bible_review_schedule`;
- `spiritual_sabbath_school_lessons` e `spiritual_adventist_canonical_content`;
- `resa_comments` e `resa_feed_impressions`;
- `account_identity_status` e `church_member_records`.

As políticas de proprietário para `spiritual_bible_review_schedule`, `spiritual_devotions` e `spiritual_growth_events` também existem. A função `private.resa_contact_allowed(uuid,uuid,text)` existe. A função `private.resa_guard_content_interaction()` existe e está ligada a `resa_comments`. A função `private.resa_guard_direct_message_privacy()` e a função `private.resa_guard_call_update()` também existem. O default de `profiles.locale` já é `pt-AO`.

Isto demonstra aplicação parcial ou equivalente de várias alterações, mas não prova equivalência integral de cada migração. Em particular, não se deve arquivar um ficheiro apenas porque a tabela principal existe: políticas, privilégios, índices, triggers, dados de seed e definições de funções também fazem parte do contrato.

## Estruturas em falta confirmadas

O catálogo não encontrou as seguintes tabelas:

| Objecto | Migração pendente relacionada | Consequência |
|---|---|---|
| `zion_person_identities` | `20261110160000_global_member_identity_transfer_integrity.sql` | Identidade global única e integridade de transferências ainda não confirmadas em produção. |
| `zion_offline_operation_receipts` | `20261112200000_secretariat_offline_sync.sql` | Ledger de idempotência da sincronização offline ausente. |
| `zion_identity_review_audit` | `20261113130000_zion_identity_candidate_discovery.sql` | Auditoria de revisão de possíveis identidades duplicadas ausente. |
| `platform_account_status` | `20270101030000_global_platform_account_status.sql` | Estado global de suspensão/desactivação ainda não está instalado na base de dados. |
| `zion_translation_suggestions` | `20261231193000_zion_translation_learning_feedback.sql` | Propostas comunitárias de tradução ainda não estão instaladas. |

Também não foram encontrados os metadados adicionais `cover_image_url`, `focus_areas`, `age_range`, `official_url` e `source_label` na tabela `ministries`; a migração `20261011100000_ministry_profile_management.sql` não pode ser considerada aplicada apenas pela existência da tabela-base.

## Evidência de alterações que já existem, mas exigem comparação de definição

- `private.resa_contact_allowed` já existe, pelo que a migração de contacto privado não deve ser executada sem comparar a definição actual com a versão proposta.
- `private.resa_guard_content_interaction` e o trigger `resa_comments_block_guard` existem; a migração de integridade de comentários pode ter sido aplicada por outra via ou substituída.
- A política `resa_comments_read` existe, mas a presença do nome não prova que a expressão seja idêntica à migração de audiência.
- A política `gov_votes_insert` existe, mas a migração pendente de âmbito de votação também altera a política de leitura; é necessário comparar expressões e autorização de membro/votante.
- A política `resa_follows_owner_insert` existe, mas não foi encontrado o trigger de privacidade `resa_guard_follow_privacy`.
- As políticas de ministérios actualmente existentes usam nomes e operações diferentes das migrações históricas de administração; não se pode substituir a autorização actual por uma política antiga sem revisão.
- A função `profiles.locale` já tem default `pt-AO`, logo a migração de normalização de locale pode ser redundante quanto ao default, mas ainda é necessário avaliar o efeito do UPDATE histórico sobre os dados.

## Dados e restrições

A tabela `church_member_records` contém actualmente 1 registo e a consulta encontrou 0 datas de nascimento nulas. A coluna `birth_date` continua nullable. A migração de obrigatoriedade para novos registos altera a função de guarda de identidade e depende do modelo de identidade global. Não se deve impor `NOT NULL` à coluna histórica: a regra desejada é validar novos registos e permitir excepções controladas para transferências históricas.

## Dependências críticas identificadas

1. `20261110160000_global_member_identity_transfer_integrity.sql` deve preceder `20261113130000_zion_identity_candidate_discovery.sql` e `20261231160000_require_birth_date_for_new_memberships.sql`, pois estas dependem de `person_identity_id` e da identidade global.
2. `20261112230000_secretariat_offline_receipt_write_boundary.sql` depende de `20261112200000_secretariat_offline_sync.sql`; não pode ser executada isoladamente.
3. `20270101030000_global_platform_account_status.sql` depende da estrutura e das funções de identidade global já existentes, incluindo `account_identity_status` e `private.is_verified_zion_global_admin()`. A instalação exige revisão do impacto de RLS restritivo, Storage, Realtime e `pgrst.db_pre_request`.
4. A migração de inteligência institucional depende das estruturas de ministérios e membros e deve ser testada quanto a privilégios, escopo hierárquico e agregação de dados.
5. A migração de sincronização offline contém uma função de escrita e uma tabela de recibos; exige testes de idempotência, concorrência, RLS e controlo de permissão antes da execução.

## Próxima fase obrigatória

A classificação completa das 42 migrações continua aberta. Para cada ficheiro ainda é necessário comparar SQL com as definições efectivas de constraints, policies, triggers, funções, índices, grants, publication membership e dados de seed. Os ficheiros históricos que apenas recriam uma fundação já existente devem ser tratados como snapshots/reconciliações, não executados automaticamente.

**Bloqueio mantido:** não executar as 42 migrações em lote, não reparar o ledger por suposição, não fazer deploy dependente de schema ainda não instalado. A execução só deve ocorrer através do workflow exclusivo Frame, com plano revisto, hash validado e aprovação.

## Inventário exacto das 42 versões pendentes

```text
20260930_foundation_core.sql
20260930_meeting_realtime_authorization.sql
20261001_production_rls_performance_hardening.sql
20261002_ministry_administration.sql
20261005_resa_production_convergence.sql
20261006190000_spiritual_canonical_content.sql
20261006200000_harden_resa_search_profiles.sql
20261006202000_harden_spiritual_growth_rls.sql
20261006204500_fix_resa_community_rls_recursion.sql
20261007094500_harden_search_rpc_privacy.sql
20261007120000_normalize_profile_locale.sql
20261008210000_resa_messaging_calling_convergence.sql
20261009100000_reconcile_ministry_administration.sql
20261009110000_bootstrap_org_ownership_departments.sql
20261011100000_ministry_profile_management.sql
20261012173000_bible_review_schedule_sync.sql
20261015223000_harden_public_default_privileges.sql
20261110160000_global_member_identity_transfer_integrity.sql
20261110170000_frame_audit_append_only.sql
20261110180000_resa_mention_ownership_guard.sql
20261110193000_resa_comment_thread_integrity.sql
20261110200000_resa_creator_analytics.sql
20261110210000_resa_follow_privacy_database_guard.sql
20261112120000_payroll_approval_authorization.sql
20261112150000_atomic_payroll_calculation.sql
20261112180000_governance_atomic_decisions_minutes.sql
20261112200000_secretariat_offline_sync.sql
20261112230000_secretariat_offline_receipt_write_boundary.sql
20261113110000_governance_vote_scope_rls.sql
20261113130000_zion_identity_candidate_discovery.sql
20261116140000_resa_comment_audience_rls.sql
20261116153000_resa_private_contact_policy_enforcement.sql
20261117120000_resa_message_and_call_notification_actions.sql
20261118050825_resa_authorization_hardening.sql
20261118072432_resa_owner_post_management.sql
20261123170000_institutional_intelligence_aggregation.sql
20261204090000_platform_admin_read_access.sql
20261207000100_resa_future_profile_cover.sql
20261230160000_spiritual_chat_context_scope.sql
20261231160000_require_birth_date_for_new_memberships.sql
20261231193000_zion_translation_learning_feedback.sql
20270101030000_global_platform_account_status.sql
```


## Verificação adicional de funções em produção

Uma segunda consulta ao catálogo de funções confirmou ausência das seguintes rotinas referenciadas pelas migrações pendentes:

- Auditoria append-only: `prevent_audit_log_mutation()`.
- Guardas de menções: `resa_guard_mention_insert()`.
- Analytics do criador: `resa_creator_analytics(date,date)`.
- Privacidade de follows: `resa_guard_follow_privacy()`.
- Aprovação e cálculo de payroll: `guard_payroll_run_approval()`, `approve_payroll_run(uuid,uuid)` e `calculate_payroll_run(uuid,uuid,jsonb)`.
- Expiração de chamadas: `expire_unanswered_resa_call(uuid)`.
- Descoberta de candidatos de identidade: `find_zion_member_identity_candidates(...)` e `guard_zion_member_identity_candidate_insert()`.
- Sincronização offline: `sync_church_member_offline(...)`.
- Inteligência institucional: `zion_institutional_intelligence(uuid)`.
- Estado global da conta: `platform_account_access_state()`, `platform_account_request_guard()` e `set_platform_account_status(...)`.
- Actualização de notificações de chamadas: `resa_update_call_notification()`.

Também se confirmou a existência de `private.resa_is_community_moderator()`, `public.resa_search_profiles(...)` e `public.search_zion_documents(...)`, o que reforça que algumas migrações históricas já foram aplicadas ou substituídas por versões equivalentes. A presença de uma função, contudo, não valida automaticamente a sua definição, grants ou search_path.

**Implicação:** várias migrações pendentes não são redundantes. Existem funcionalidades de segurança e operação realmente ausentes. A lista de funções ausentes deve ser reconciliada com os triggers e grants antes de qualquer plano de execução.

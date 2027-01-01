# Auditoria das 43 migrações pendentes — 2027-01-01

Projeto Supabase: `wwdchvadowqakvrxcnkz`  
Branch auditada: `main`  
Commit de referência das alterações SQL: `86ded3a51b2347a65a35eac6966fa6149cc078d3`

## Estado confirmado

- Migrações locais activas: 217.
- Migrações no ledger remoto: 174.
- Migrações locais ainda não registadas no ledger: 43.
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


## Comparação de definições e triggers — RESA / auditoria

A comparação directa das definições em produção com as migrações pendentes eliminou algumas ambiguidades:

### RESA comentários

A função instalada `private.resa_guard_content_interaction()` valida autor autenticado, visibilidade, moderação e bloqueios, mas **não valida a integridade do comentário-pai**. A migração `20261110193000_resa_comment_thread_integrity.sql` acrescenta a validação de que a resposta pertence à mesma publicação e de que o comentário-pai continua activo. Esta migração é uma correcção necessária, não um duplicado.

A política actual `resa_comments_insert` apenas confirma `author_id = auth.uid()`. A migração de audiência `20261116140000_resa_comment_audience_rls.sql` precisa de ser mantida no plano porque a política actual não comprova, por si só, que o actor pode ver a publicação. O trigger actual faz parte da defesa em profundidade, mas não substitui a política RLS.

### RESA menções

A política actual `resa_mentions_insert` apenas confirma `mentioned_by = auth.uid()`. Não exige que o autor seja o autor da publicação, nem confirma estado activo da publicação, existência do perfil mencionado ou bloqueio entre contas. Não existe trigger de ownership de menções. A migração `20261110180000_resa_mention_ownership_guard.sql` contém uma defesa necessária e deve permanecer pendente até aplicada e testada.

### RESA follows

A política actual `resa_follows_authenticated_read` usa `USING (true)`, permitindo que qualquer utilizador autenticado leia todas as relações de seguimento. A política de inserção chama `private.resa_contact_allowed`, mas não existe o trigger de guarda de privacidade. A migração `20261110210000_resa_follow_privacy_database_guard.sql` acrescenta validação ao nível da base de dados e é necessária. A política de leitura ampla deve ser avaliada separadamente com o contrato de privacidade do produto antes de qualquer alteração: não a substituí automaticamente para não quebrar contagens públicas legítimas ou a experiência de seguidores.

### Auditoria append-only

Não existe o trigger `audit_logs_append_only_guard` nem a função `public.prevent_audit_log_mutation()`. A migração `20261110170000_frame_audit_append_only.sql` é necessária para bloquear UPDATE/DELETE de auditoria. Antes de executar, deve ser testado o efeito sobre rotinas de retenção/administrativas; a regra de produção deve preservar o carácter append-only e qualquer excepção de manutenção deve ser explicitamente privilegiada e auditada, nunca aberta às roles da aplicação.

### Transferências de membros

O trigger `church_member_transfer_apply` já existe, mas a coluna `church_member_records.person_identity_id` e a tabela `zion_person_identities` não existem. Logo, a lógica de transferência actualmente instalada não representa ainda a identidade global única prevista pelo novo modelo. A migração `20261110160000_global_member_identity_transfer_integrity.sql` continua necessária. Deve ser executada antes da descoberta de candidatos e da exigência de data de nascimento.

### Payroll

As funções de autorização e cálculo verificadas não existem: `private.guard_payroll_run_approval()`, `public.approve_payroll_run(...)` e `public.calculate_payroll_run(...)`. As migrações `20261112120000_payroll_approval_authorization.sql` e `20261112150000_atomic_payroll_calculation.sql` são alterações reais em falta. O cálculo deve ser testado com casos de múltiplos contratos, empregados sem contrato, fórmulas não suportadas, moeda divergente, duplicação de empregados e totais inconsistentes antes de qualquer execução em produção.

## Classificação confirmada nesta passagem

| Migração | Decisão baseada em evidência |
|---|---|
| `20261110160000_global_member_identity_transfer_integrity.sql` | Necessária; tabela/coluna globais ausentes. |
| `20261110170000_frame_audit_append_only.sql` | Necessária; trigger e função ausentes. |
| `20261110180000_resa_mention_ownership_guard.sql` | Necessária; trigger ausente e RLS de inserção insuficiente. |
| `20261110193000_resa_comment_thread_integrity.sql` | Necessária; função instalada não valida o comentário-pai. |
| `20261110200000_resa_creator_analytics.sql` | Necessária; função privada/pública de analytics não encontrada. |
| `20261110210000_resa_follow_privacy_database_guard.sql` | Necessária; trigger de privacidade ausente. |
| `20261112120000_payroll_approval_authorization.sql` | Necessária; guard e RPC de aprovação ausentes. |
| `20261112150000_atomic_payroll_calculation.sql` | Necessária; RPC de cálculo ausente. |
| `20261112200000_secretariat_offline_sync.sql` | Necessária; recibos e RPC de sincronização ausentes. |
| `20261112230000_secretariat_offline_receipt_write_boundary.sql` | Dependente; só pode ser executada após a migração anterior. |
| `20261113130000_zion_identity_candidate_discovery.sql` | Necessária; tabela de auditoria e RPC ausentes; depende da identidade global. |
| `20261116140000_resa_comment_audience_rls.sql` | Necessária; política actual de inserção não verifica a audiência. |
| `20261231160000_require_birth_date_for_new_memberships.sql` | Necessária após identidade global; manter nullable para histórico e validar novos registos no trigger. |
| `20270101030000_global_platform_account_status.sql` | Necessária; tabela/RPCs de estado global ausentes. |

**Nota sobre follows:** a política de leitura ampla `USING (true)` foi identificada como uma questão de privacidade, mas não foi alterada nesta passagem porque a política de produto para exibição pública de contagens/listas deve ser distinguida da exposição integral de relações. A próxima correcção deve restringir a leitura de listas de seguidores/seguindo por consentimento e visibilidade, preservando contagens agregadas públicas quando permitido.

## Estado de conclusão

A reconciliação já tem prova suficiente para afirmar que as migrações acima não são duplicados e contêm controlos de segurança/funcionalidade realmente ausentes. Não é seguro afirmar que todas as 42 estão classificadas individualmente: as migrações fundacionais e algumas convergências históricas ainda exigem comparação integral de SQL, dados, constraints, índices e grants.

Nenhuma migração foi aplicada e nenhum dado foi modificado. A execução continua bloqueada pelo workflow exclusivo Frame até a fila completa estar classificada e validada.


## Verificação do impacto global da migração de estado de conta

A consulta ao catálogo confirmou **138 tabelas públicas com RLS activo**. A migração `20270101030000_global_platform_account_status.sql` instala uma política restritiva `platform_account_active_gate` em todas as tabelas públicas com RLS, além de Storage e Realtime, e configura `authenticator.pgrst.db_pre_request`.

No estado actual, a role `authenticator` não tem `pgrst.db_pre_request` configurado em `rolconfig`; portanto, a migração não está a substituir um hook previamente configurado. A alteração introduz um novo ponto global de controlo de acesso e tem de ser validada com:
- pedidos PostgREST autenticados e anónimos;
- RPCs SECURITY DEFINER, incluindo o bypass estritamente limitado a `platform_account_access_state`;
- Storage upload/download/list;
- Realtime broadcast/presence;
- chamadas de serviço com `service_role`;
- sessão do Super Admin fundador;
- conta activa, suspensa sem prazo, suspensa com prazo expirado e desactivada.

**Risco operacional:** a migração altera o comportamento de acesso transversal em 138 tabelas de uma só vez. Deve ser executada apenas depois de uma suite de regressão que prove que o Super Admin permanece imune a bloqueios, que utilizadores activos não perdem acesso e que contas suspensas/desactivadas não conseguem contornar o bloqueio através de RPCs SECURITY DEFINER. A API deve manter fail-closed quando não consegue confirmar o estado, mas o endpoint de consulta de estado precisa continuar acessível para que a sessão possa ser explicada e recuperada.

A migração `20261231160000_require_birth_date_for_new_memberships.sql` também foi revista: mantém `birth_date` nullable na tabela para preservar transferências históricas e impõe a regra no trigger de inserção. A tabela tem 1 registo e 0 datas de nascimento nulas nesta fotografia, mas isso não justifica tornar a coluna globalmente NOT NULL.

## Guardrail de execução

A migração de estado global de conta, a migração de identidade global e as migrações de payroll são alterações de alto impacto. A ordem não pode ser inferida apenas pelo timestamp: cada dependência tem de estar satisfeita e cada bloco tem de ter testes específicos. Não foi executado `apply_migration`, SQL DDL, `migration repair` ou deployment nesta auditoria.


## Correcção implementada no repositório — privacidade do grafo de follows

A política activa em produção foi confirmada exactamente como `USING (true)` para `authenticated`. Isto permitia ler todas as relações de seguimento, independentemente da privacidade dos perfis.

Foi criada a migração adicional:

`20270101040000_resa_follow_visibility_privacy_hardening.sql`

A correcção:
- remove a política de leitura ampla `resa_follows_authenticated_read`;
- substitui a leitura por uma função privada de autorização que confirma o utilizador autenticado;
- permite ao utilizador consultar as suas próprias relações;
- permite leitura entre terceiros apenas quando ambos os perfis são públicos ou quando o visualizador tem relação recíproca (amizade mútua) com ambos os participantes;
- mantém os perfis privados ocultos a terceiros;
- restringe EXECUTE da função auxiliar a `authenticated`, sem expor uma RPC pública.

Foram adicionados:
- `supabase/tests/resa_follow_visibility_privacy_fixture.sql`
- `supabase/tests/resa_follow_visibility_privacy_regression.sql`
- execução automatizada no job Repository integrity do ZION CI.

Commit da migração: `a043ed957a639544880ab860a0f3fd2acafa086d`  
Commit da integração CI: `e693af6e01f15f7806645b21323c43f99785469c`

**Estado da correcção:** código e regressões adicionados ao `main`; CI e Frame estão em execução/aguardam execução no momento desta actualização. A migração ainda não foi aplicada à base de dados de produção. O Frame é o único canal autorizado para aplicar esta migração depois da revisão completa da fila.

## Nota sobre as 42 migrações históricas

A migração `20260930_foundation_core.sql` contém vários `CREATE POLICY` sem `DROP POLICY IF EXISTS`, apesar de a fundação já estar parcialmente instalada. Não deve ser executada cegamente contra produção: pode falhar por políticas duplicadas e deixar a execução parcialmente concluída se não estiver transaccional. O ficheiro é uma snapshot de fundação, não uma migração incremental segura para reaplicação.

A migração `20261001_production_rls_performance_hardening.sql` recria políticas RESA e de notificações. A base de dados contém algumas políticas correspondentes, mas não todas; e a existência de `resa_follows_authenticated_read` torna insuficiente executar o ficheiro sem a migração de privacidade acima. A nova migração correctiva foi adicionada depois da fila histórica para fechar essa exposição.

A migração `20261007120000_normalize_profile_locale.sql` já tem o default `pt-AO` em produção. A operação de UPDATE de dados legados só deve ser considerada redundante depois de verificar se ainda existem linhas com locale `pt`; não deve ser usada como motivo para alterar novamente o default.

## Limite de execução mantido

A migração de privacidade foi criada como nova alteração incremental, em vez de editar uma migração histórica já restaurada. Não se alterou o ledger, nem se aplicou DDL directamente em produção. O Frame plan/dry-run deve agora incluir esta nova versão e a fila completa tem de ser revista antes de executar.


## Reconciliação adicional dos snapshots históricos — 2027-01-01

Foi feita comparação directa das definições SQL de quatro migrações pendentes com o catálogo real de produção. Os SQL originais foram preservados em `supabase/migration-archive/` e as migrações activas foram neutralizadas com `SELECT 1`, sem alterar o ledger remoto nem a base de dados.

| Migração | Evidência em produção | Decisão |
|---|---|---|
| `20260930_foundation_core.sql` | As tabelas centrais de identidade, organização, memberships e governance já existem. As políticas `audit_insert_actor` e `unit_memberships_*_admin` já existem; a política de memberships actual foi consolidada por regras posteriores de autoridade global. | Snapshot de fundação neutralizado; evita colisões de políticas e não reaplica uma fundação antiga. SQL integral preservado no arquivo. |
| `20260930_meeting_realtime_authorization.sql` | As quatro políticas Broadcast/Presence já existem em `realtime.messages`, com validação de participante aceite/presente, sala aberta e não bloqueada. | Migração neutralizada; evita erro de política duplicada. SQL integral preservado no arquivo. |
| `20261001_production_rls_performance_hardening.sql` | Os quatro índices de governance referidos já existem. A política actual de conteúdos valida audiência, bloqueios e moderação; a de live usa `private.resa_has_live_access(id)`. As políticas antigas deste ficheiro usariam apenas `visibility='public'`/proprietário e seriam permissivas adicionais por OR de RLS. | Migração neutralizada integralmente; evita regressão de privacidade e não perde os índices já instalados. SQL integral preservado no arquivo. |
| `20261005_resa_production_convergence.sql` | Trigger de perfil, trigger de notificação e publicação Realtime já existem. A RPC actual `resa_search_profiles` valida visibilidade por perfil, mutes e query bounds. As políticas actuais de membros de conversação usam helper de membership e regras de criação/gestão posteriores. O SQL antigo reintroduziria auto-inscrição/auto-actualização e uma pesquisa de perfis menos restritiva. | Migração neutralizada integralmente; evita regressão de autorização e privacidade. SQL integral preservado no arquivo. |
| `20261002_ministry_administration.sql` | As cinco tabelas existem, têm as colunas da fundação e RLS activo. As políticas de leitura deste ficheiro coincidem com as regras de leitura actualmente instaladas; as regras de escrita actuais são mais completas e permanecem intactas. Índices-base existem. | Mantida como migração idempotente; pode reassertar as políticas de leitura sem substituir as políticas de escrita avançadas. |

### Verificação específica de RESA

A função instalada `public.resa_search_profiles(text, integer)` já exige consulta com limites, aplica `private.resa_profile_visibility_allowed`, oculta resultados de perfis privados, respeita silenciamentos e só pesquisa e-mail quando a visibilidade é pública. O snapshot de 5 de Outubro substituía esta implementação por uma versão anterior que não continha estas salvaguardas.

As políticas instaladas de `resa_contents` e `resa_live_sessions` também são mais restritivas que as políticas históricas propostas em 1 de Outubro. Em PostgreSQL RLS, políticas permissivas aplicáveis são combinadas por OR; acrescentar uma política antiga mais ampla não seria inofensivo mesmo mantendo a política moderna.

### Limites desta alteração

- Apenas ficheiros do repositório foram alterados.
- Os quatro SQL originais foram preservados integralmente no arquivo histórico.
- Nenhum SQL foi aplicado à base de dados de produção.
- Nenhum registo do ledger remoto foi criado, removido ou reparado.
- O workflow Frame continua a ser o único canal de execução de migrações.
- A fila restante continua a exigir revisão individual; esta passagem não declara as restantes migrações como seguras.


## Reconciliação de migrações espirituais e RESA — 2027-01-01

Foram revistos seis ficheiros adicionais, comparando SQL, policies, funções, privilégios, constraints, índices e dados existentes em produção.

| Migração | Evidência | Decisão |
|---|---|---|
| `20261006190000_spiritual_canonical_content.sql` | As duas tabelas existem, com constraints e índices de pesquisa correspondentes; RLS está activo; as duas policies de leitura autenticada e grants estão presentes. A tabela de lições tem ainda colunas adicionais posteriores. Existem 2 lições e 0 linhas no catálogo canónico. | Mantida como reassert idempotente da estrutura base e das policies já existentes. |
| `20261006200000_harden_resa_search_profiles.sql` | A RPC instalada é mais restritiva: exige consulta entre 2 e 120 caracteres, usa `private.resa_profile_visibility_allowed`, respeita mutes e só pesquisa e-mail quando o perfil é público. | SQL antigo arquivado e migração neutralizada para não rebaixar a privacidade. |
| `20261006202000_harden_spiritual_growth_rls.sql` | As quatro policies de proprietário (SELECT/INSERT em devotions e growth events) já existem com as mesmas expressões de `auth.uid()`. | Mantida como reassert idempotente das policies actuais. |
| `20261006204500_fix_resa_community_rls_recursion.sql` | A função instalada liga `p_user_id` a `auth.uid()`; as policies actuais preservam membros de comunidades privadas e limitam a auto-actualização a sair como membro normal. A versão histórica remove esses limites e poderia permitir auto-promoção para owner/moderator. | SQL antigo arquivado e migração neutralizada para evitar escalada de privilégios e regressão de acesso. |
| `20261007094500_harden_search_rpc_privacy.sql` | A RPC actual é SECURITY INVOKER, usa o search_path esperado, respeita visibilidade pública ou membership organizacional e não permite EXECUTE a anon; authenticated tem EXECUTE. | Mantida; reassert de implementação e privilégios compatível com o estado real. |
| `20261007120000_normalize_profile_locale.sql` | Default já é `pt-AO`, mas ainda existe 1 perfil com locale `pt` e 6 com `pt-AO`. | Mantida como correcção de dados pendente; altera apenas as linhas legadas com locale `pt` e actualiza `updated_at`. |

### Nota de segurança do catálogo canónico

A policy actual de `spiritual_adventist_canonical_content` permite SELECT a todos os utilizadores autenticados (`USING (true)`) apesar de a tabela distinguir `draft`, `published` e `archived`. A tabela está vazia neste momento, pelo que não há registos actuais expostos. A política de publicação editorial deve ser definida antes de inserir conteúdo em estado draft/archived: publicação pública autenticada versus acesso reservado a editores/administração. Não foi alterada nesta passagem para não inventar um papel editorial que ainda não está confirmado no modelo.

### Preservação histórica

Os SQL originais das migrações neutralizadas nesta passagem foram preservados em `supabase/migration-archive/`. As migrações activas executam apenas `SELECT 1`, permitindo ao Frame registar a versão histórica sem reaplicar permissões obsoletas. Não houve alteração de schema nem de dados de produção.


## Reconciliação de mensagens, ministérios e privilégios — 2027-01-01

| Migração | Evidência em produção | Decisão |
|---|---|---|
| `20261008210000_resa_messaging_calling_convergence.sql` | A política actual de inserção em membros de conversação só permite adicionar terceiros quando o actor é o criador. A versão antiga também aceitava `user_id = auth.uid()`, permitindo auto-inscrição arbitrária em conversas. A policy de criação de ministérios actual exige permissão e `created_by = auth.uid()`; a versão antiga retirava a validação de autoria. As cinco tabelas já estão na publicação Realtime. | SQL integral arquivado; migração neutralizada. |
| `20261009100000_reconcile_ministry_administration.sql` | As policies actuais de ministérios preservam autoria e distinguem gestores, líderes verificados e membros activos. O SQL histórico adicionava policies permissivas de auto-inscrição e submissão de relatórios, que seriam combinadas por OR com as actuais. Programas e relatórios estão vazios; faltavam constraints de comprimento e intervalo de datas. | SQL original arquivado. Migração activa substituída por três constraints de dados, adicionadas `NOT VALID` e validadas, sem alterar policies, grants ou memberships. |
| `20261009110000_bootstrap_org_ownership_departments.sql` | A role `organization_owner` existe; a organização existente já tem membership do criador e unidades Finanças/Recursos Humanos. A migração usa `NOT EXISTS` e `ON CONFLICT DO NOTHING`. | Mantida: seed idempotente, sem lacunas nem duplicação na fotografia actual. |
| `20261011100000_ministry_profile_management.sql` | As cinco colunas de perfil ministerial ainda não existem. | Mantida: migração aditiva necessária; a constraint valida que `focus_areas` é um array JSON. |
| `20261012173000_bible_review_schedule_sync.sql` | Tabela, colunas, constraints, índice e as três policies de proprietário já existem. RLS está activo. O grant actual ainda incluía DELETE para authenticated, embora não exista policy DELETE. | Mantida e endurecida com `REVOKE DELETE ... FROM authenticated`; anon continua sem privilégios. |
| `20261015223000_harden_public_default_privileges.sql` | Default ACLs de postgres no schema public já excluem anon para tabelas, funções e sequences; authenticated não recebe TRUNCATE, REFERENCES ou TRIGGER por defeito. | Mantida como reassert idempotente de default privileges. |

### Testes adicionados

- `historical_migration_safety.test.cjs`: confirma que os sete snapshots neutralizados continuam sem DDL e que o SQL original permanece arquivado.
- `ministry_integrity_reconciliation_fixture.sql` e `ministry_integrity_reconciliation_regression.sql`: testam constraints, rejeição de nomes/títulos inválidos, intervalo de datas e preservação de policy; a migração é aplicada duas vezes para testar idempotência.
- `bible_review_schedule_grant_fixture.sql` e `bible_review_schedule_grant_regression.sql`: testam grants de authenticated/anon, RLS e ausência de DELETE.
- O workflow ZION CI foi ampliado para executar estes testes em PostgreSQL 16 descartável.

**Atenção:** o Frame dry-run mais recente, no commit `86ded3a51b2347a65a35eac6966fa6149cc078d3`, terminou com sucesso e não executou migrações. O workflow confirmou a fila completa como dry-run; execução continua separada, manual e protegida.

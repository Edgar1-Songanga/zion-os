# Reconciliação ao vivo — ministérios e privilégios PostgreSQL

Data: 2027-01-01  
Project Supabase: `wwdchvadowqakvrxcnkz`  
Branch: `main`  
Tipo de verificação: somente leitura do catálogo PostgreSQL e dos dados.

## Resultado

A fundação de ministérios está instalada, mas a camada de perfil ministerial ainda não está completa. Foram confirmadas as seguintes condições:

- As cinco tabelas `ministries`, `ministry_leaders`, `ministry_programs`, `ministry_members` e `ministry_reports` existem.
- As cinco tabelas têm RLS activo.
- Os índices-base de ministérios, líderes, programas e relatórios existem.
- A role `organization_owner` existe.
- A organização actual já tem membership activo do criador e as unidades Finanças e Recursos Humanos; a migração de bootstrap não tem lacunas nesta fotografia.
- As políticas actuais de escrita são mais completas que as políticas históricas de leitura. A migração de fundação de 2 de Outubro apenas remove e recria as políticas de leitura com expressões equivalentes às actualmente instaladas; não remove as políticas de escrita avançadas.
- Os metadados `cover_image_url`, `focus_areas`, `age_range`, `official_url` e `source_label` ainda não existem em `public.ministries`.
- As três constraints da reconciliação de 9 de Outubro ainda não existem: nome de programa, intervalo de datas e título de relatório.
- `ministry_programs` e `ministry_reports` estão vazias. Não há linhas existentes que possam falhar as três constraints.
- Os default ACLs de `postgres` já excluem `anon` para tabelas, funções e sequences; `authenticated` já não recebe TRUNCATE, REFERENCES ou TRIGGER por defeito. A migração de hardening de default privileges é um reassert idempotente do estado observado.

## Classificação revista

| Migração | Evidência | Decisão |
|---|---|---|
| `20261002_ministry_administration.sql` | Tabelas, índices, RLS e policies de leitura já existem. Policies de escrita actuais permanecem separadas e mais completas. | Reassert compatível das policies de leitura; preservar as policies de escrita existentes. |
| `20261009100000_reconcile_ministry_administration.sql` | Três constraints ausentes; tabelas de programas e relatórios vazias. | Necessária; adicionar constraints como NOT VALID e validar na mesma migração. Não alterar policies. |
| `20261009110000_bootstrap_org_ownership_departments.sql` | Owner membership e unidades Finanças/Recursos Humanos já existem. | Idempotente e sem lacunas nesta fotografia. |
| `20261011100000_ministry_profile_management.sql` | Cinco colunas de perfil ministerial ausentes. | Necessária; migração aditiva, com colunas JSON focus_areas e check de array. |
| `20261015223000_harden_public_default_privileges.sql` | ACLs de postgres já correspondem às revogações propostas. | Reassert idempotente; não altera ACLs geridas por supabase_admin. |

## Testes

Foi acrescentado um teste estático ao conjunto `historical_migration_safety.test.cjs` para garantir que a migração de perfil ministerial:
- acrescenta as cinco colunas com `ADD COLUMN IF NOT EXISTS`;
- mantém a validação de `focus_areas` como array JSON;
- não altera policies nem grants.

A migração de constraints já tem regressão PostgreSQL descartável para nomes/títulos demasiado curtos, intervalo de datas invertido e preservação da policy RLS.

## Limites

Esta verificação não executou DDL, não alterou dados, não modificou o ledger remoto e não aplicou migrações. As migrações permanecem sob execução exclusiva do workflow Frame. A ausência das colunas e constraints significa que a funcionalidade completa de perfil ministerial e integridade de programas/relatórios ainda não está instalada em produção.

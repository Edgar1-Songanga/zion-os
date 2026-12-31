# Frame — Relatório forense da divergência de migrações

**Data da leitura:** 2026-12-31  
**Projeto:** ZION Supabase `wwdchvadowqakvrxcnkz`  
**Branch:** `main`  
**Natureza:** leitura somente; nenhuma migração foi executada e nenhum registo do ledger foi alterado.

## 1. Causa exata da falha atual

O workflow `.github/workflows/frame-production-migrations.yml` consegue:
- validar a configuração;
- gerar o plano imutável;
- ligar-se à base de dados de produção;
- ler o ledger remoto.

Falha no passo **Dry-run complete migration queue**. O Supabase CLI devolve:

`Remote migration versions not found in local migrations directory.`

O erro acontece antes de qualquer aplicação de SQL. O CLI interrompe o dry-run porque encontra versões registadas no histórico remoto para as quais não encontra ficheiros locais com a mesma versão.

Isto é uma divergência entre o ledger remoto e o inventário versionado. Não é evidência de que todas as migrações listadas estejam por executar.

## 2. Fotografia comparativa

| Medida | Resultado |
|---|---:|
| Registos no ledger remoto | 172 |
| Ficheiros SQL locais | 186 |
| Ficheiros locais com prefixo de 14 dígitos | 164 |
| Ficheiros locais com prefixo legado de 8 dígitos | 22 |
| Versões remotas sem ficheiro local com a mesma versão de 14 dígitos | 117 |
| Dessas 117, com candidato de nome local semelhante | 91 |
| Sem candidato de nome local semelhante | 26 |
| Ficheiros locais de 14 dígitos cuja versão não consta do ledger remoto | 109 |

**Interpretação importante:** os 91 candidatos por nome são pistas de renomeação, não prova de equivalência SQL. Os 26 sem candidato exigem recuperação de histórico Git ou investigação específica. Os 109 ficheiros locais não registados não podem ser automaticamente classificados como pendentes: alguns podem ser versões renomeadas de migrações já aplicadas; outros podem ser alterações realmente novas.

## 3. Versões remotas sem candidato de nome local semelhante

As seguintes 26 versões precisam de recuperação ou explicação histórica:

| Versão remota | Nome no ledger |
|---|---|
| 20260930132113 | 20260930_identity_bootstrap_policies |
| 20260930134441 | organization_unit_membership_management |
| 20260930135409 | governance_core |
| 20260930135432 | governance_quorum |
| 20260930140853 | institutional_meeting_room_core |
| 20260930141849 | harden_meeting_control_trigger_search_path |
| 20261001033914 | production_rls_performance_hardening_v2 |
| 20261002071722 | resa_moderation_permission |
| 20261003192615 | 20261003_production_fk_indexes |
| 20261005055350 | resa_prayer_production |
| 20261005073824 | resa_calls_and_realtime_signaling |
| 20261005073855 | fix_call_participant_rls_recursion |
| 20261005164050 | resa_production_convergence_messaging_notifications_live |
| 20261006064350 | 20261006_profile_privacy_production |
| 20261006064627 | harden_security_definer_execute_privileges |
| 20261007133003 | harden_finance_validation_function |
| 20261007133204 | harden_finance_validation_function_execute |
| 20261015211637 | harden_public_default_privileges_postgres |
| 20261019004522 | fix_resa_search_profiles_email_oracle |
| 20261019054114 | close_delete_gap_finance_payroll_hr |
| 20261019104528 | church_member_transfer_acceptance |
| 20261020020525 | giving_payments_foundation |
| 20261020070237 | giving_member_visibility |
| 20261020070553 | giving_treasurer_list_and_public_verification |
| 20261229144749 | expose_verified_badge_in_public_profiles |
| 20261230151306 | spiritual_chat_persist_context_scope |

## 4. Estratégia segura de reconciliação

Não usar `migration repair --status reverted` em massa, nem criar migrações vazias. Também não executar novamente SQL que possa já ter sido aplicado.

A reconciliação deve ser feita por versão, com prova auditável:

1. **Recuperar o original:** procurar no histórico Git o ficheiro que corresponde exatamente à versão remota; recuperar conteúdo histórico quando existir.
2. **Comparar conteúdo:** calcular SHA-256 do SQL recuperado e dos ficheiros locais candidatos. Igualdade byte a byte é prova forte de renomeação; sem igualdade, rever o diff SQL e a intenção de cada instrução.
3. **Classificar cada versão:** `REMOTE_FILE_MISSING`, `RENAMED_EXACT_MATCH`, `RENAMED_REVIEW_REQUIRED`, `LOCAL_NEW_PENDING`, `LOCAL_ALREADY_APPLIED_PROVEN` ou `UNRESOLVED`.
4. **Verificar o estado real:** para candidatos divergentes, verificar objetos, constraints, policies, triggers, funções e dados relevantes na produção, em leitura somente, antes de decidir se a versão local já foi aplicada sob outro timestamp.
5. **Preparar plano de reconciliação:** restaurar os ficheiros históricos corretos e propor apenas as correções de ledger estritamente justificadas por evidência. Cada eventual `migration repair` deve ser específico, documentado e aprovado; nunca em lote sem classificação.
6. **Repetir dry-run:** só considerar a divergência resolvida quando o plano do Frame terminar sem versões remotas ausentes e sem SQL inesperado pendente.
7. **Execução separada:** aplicar migrações realmente novas apenas depois de aprovação explícita, hash do plano e salvaguardas já exigidas pelo Frame.

## 5. O que permanece bloqueado

- Não executar migrações de produção.
- Não reparar o ledger por suposição.
- Não criar ficheiros vazios para satisfazer o CLI.
- Não eliminar ficheiros de migração atuais apenas por não aparecerem no ledger.
- Não tratar semelhança de nomes como prova de SQL equivalente.
- Não alterar tabelas, dados, políticas RLS ou triggers de produção durante esta reconciliação.

## 6. Critério de conclusão

O Frame só fica verde quando:
- cada uma das 172 entradas remotas tem correspondência local verificável ou decisão de reconciliação fundamentada;
- cada migração local é classificada como já aplicada, nova e pendente, duplicada por renomeação comprovada ou ainda não resolvida;
- o dry-run é limpo e não propõe reaplicar SQL já executado;
- o relatório e o hash do plano ficam preservados como evidência.

**Conclusão:** a falha é real e reproduzível, mas é uma divergência histórica de versões. A correção correta é reconstruir a cadeia de proveniência das migrações, não silenciar o erro do Supabase CLI.

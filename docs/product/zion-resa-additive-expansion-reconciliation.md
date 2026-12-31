# ZION RESA — Reconciliação de Capacidades e Expansão Aditiva

**Estado:** auditoria de código e plano incremental complementar  
**Base auditada:** branch `main`, commit `34c7f5c45ca6b91623ebedaf58ae156f2ad87164`  
**Regra:** preservar os módulos e contratos existentes; ampliar apenas onde a evidência demonstra uma lacuna.  
**Limite:** código, testes ou migrações no repositório não provam, por si só, que uma funcionalidade esteja operacional ou validada em produção.

## 1. Resultado executivo

O ZION RESA já contém uma base espiritual e ministerial considerável. Não devemos reconstruir essa base nem criar módulos paralelos para Bíblia, oração, Escola Sabatina, Ministério Jovem, clubes, progressão ou comunidade.

A expansão deve concentrar-se em três frentes:
1. **Consolidar fluxos existentes:** Bíblia e fontes adventistas, Escola Sabatina, ministérios, juventude, oração e acompanhamento.
2. **Adicionar capacidades realmente ausentes:** serviço à comunidade e um fluxo privado de cuidado e encaminhamento que vá além do feed de oração.
3. **Fechar salvaguardas:** consentimento parental verificável, proteção de menores, acessos por função, retenção e auditoria.

## 2. Capacidades existentes no código — preservar e ampliar

| Área | Evidência encontrada | Tratamento |
|---|---|---|
| Bíblia e cânone adventista | `apps/api/src/spiritual/bible/`, `apps/api/src/spiritual/adventist/adventist-canon.*`, serviços ligados no `spiritual.module.ts` | Preservar. Ampliar fontes, proveniência, versões, referências e testes de recuperação. |
| Escola Sabatina | `sabbath-school.controller.ts`, `sabbath-school.service.ts`, repositório Supabase, página `/sabbath-school`; classes, listas, sessões e presenças em `department-operations.*` | Preservar os domínios de lições e operações de classe. Melhorar integração e validação de conteúdo atual, sem duplicar cadastro de membros. |
| Oração RESA | `apps/api/src/resa/application/resa-operational.service.ts`; rota `/v1/resa/prayer`; componentes `PrayerRequestForm` e `PrayerFeed`; tabelas `resa_prayer_requests` e `resa_prayer_intercessions` | Preservar o fluxo social e as opções de visibilidade. Não o transformar numa ficha pastoral nem expor pedidos privados. |
| Devoção e crescimento espiritual | `apps/api/src/spiritual/devotion/`, `growth/`, `spiritual-progress.controller.ts`, página `/spiritual-growth` | Preservar. Manter métricas factuais, voluntárias e não punitivas; nunca criar pontuação de fé. |
| Ministério e departamentos | `apps/api/src/spiritual/ministry/`, `department-operations.*`, `apps/web/components/ministry/` | Preservar catálogo, perfis, dirigentes, programas e operações existentes. Acrescentar fluxos específicos apenas quando necessários e governados. |
| Ministério Pessoal e seguimento | `personal_ministry_follow_ups`, operações em `department-operations.service.ts` | Reutilizar como fundamento de seguimento consentido. Não reutilizar para armazenar casos sensíveis sem rever finalidade, acesso e retenção. |
| Juventude, Aventureiros e Desbravadores | `apps/api/src/spiritual/youth/`, página `/youth`, componentes `apps/web/components/youth/`; tabelas de clubes, membros, líderes, progressão, atividades e investiduras | Preservar a estrutura por programa. Completar proteção de menores e validação de requisitos oficiais antes de ampliar o uso. |
| Comunidades RESA | `apps/api/src/resa/application/resa-operational.service.ts`, `apps/web/app/community/`, componentes de comunidades e políticas RLS | Preservar. Manter a separação entre comunidade social, audiência institucional e informação pastoral privada. |
| IA espiritual | `apps/api/src/ai/spiritual-ai.service.ts`, `apps/api/src/spiritual/spiritual-chat.controller.ts`, `services/spiritual-chat-engine/` e especificação de inteligência espiritual | Preservar. Reforçar grounding em fontes, distinção entre doutrina e interpretação e encaminhamento humano. |

## 3. Lacunas confirmadas na inspeção do repositório

### 3.1 Serviço à Comunidade e Solidariedade

A pesquisa de nomes e ficheiros do repositório não encontrou um domínio ADRA, gestão de voluntariado, campanhas de ajuda, registo de necessidades ou confirmação de entrega de assistência.

A ocorrência de `VOLUNTEER` na fundação de RH/Payroll representa um tipo de vínculo laboral; não constitui um sistema de voluntariado comunitário.

**Decisão:** acrescentar uma capacidade de serviço comunitário ligada aos ministérios e à missão da Igreja, apresentada na experiência administrativa e pública sob a designação discreta **Serviço à Comunidade**. O propósito solidário deve ser percebido pelas atividades e pelo serviço prestado, sem transformar o nome de uma organização ou sigla num rótulo central da plataforma. A identidade denominacional permanece no contexto institucional, na governação e nas políticas, não como publicidade obrigatória em cada ecrã. Não criar um segundo sistema de membros ou uma carteira financeira.

Capacidades mínimas a desenhar:
- projetos e campanhas com entidade responsável, âmbito territorial, objetivo, datas e estado;
- necessidades e pedidos de assistência com recolha mínima de dados;
- triagem/verificação e encaminhamento para equipa autorizada;
- voluntários, competências, disponibilidade, atribuições e presença;
- inventário de bens doados e entregas, se a organização optar por gerir bens;
- registo de apoio aprovado, preparado e efetivamente entregue;
- prestação de contas agregada, trilho de auditoria e proteção contra duplicação;
- política de retenção e eliminação de dados pessoais.

A assistência não pode depender de conversão, frequência religiosa, contribuição financeira ou adesão ao RESA. Dados de beneficiários devem ficar separados do feed social e do analytics geral. Qualquer movimento financeiro continua sujeito ao domínio financeiro e às aprovações existentes; o novo fluxo não deve custodiar fundos de terceiros.

### 3.2 Espaço de Esperança / cuidado privado

O RESA já possui pedidos de oração com visibilidade configurável e intercessão. O ZION também possui seguimento do Ministério Pessoal com consentimento e retenção configurada.

Contudo, `apps/web/components/pastoral/PastoralDashboard.tsx` declara que os indicadores ainda não estão ligados aos registos reais. Os componentes pastorais encontrados não demonstram um fluxo completo de gestão de casos.

**Decisão:** não duplicar o pedido de oração nem converter o feed em registo pastoral. Acrescentar um fluxo separado e privado de pedido de conversa/apoio/encaminhamento, ligado à identidade existente apenas com consentimento e finalidade explícita.

Estados propostos: recebido, consentimento confirmado, atribuído, contacto tentado, acompanhamento agendado, encaminhado, concluído, retirado. O conjunto final deve ser validado com responsáveis pastorais e de proteção.

Requisitos:
- visibilidade privada por defeito;
- encaminhamento apenas para pessoa com função e âmbito autorizados;
- acesso mínimo necessário e registo de cada consulta/alteração sensível;
- consentimento para partilhar com pastor, ancião, profissional ou serviço externo;
- separação entre pedido de oração social e pedido confidencial de cuidado;
- política de retenção aprovada e capacidade de retirada/encerramento;
- protocolo de escalada humana para risco de abuso, violência, autoagressão ou perigo imediato;
- proibição de pontuação espiritual ou inferir afastamento da fé a partir de ausência/atividade.

### 3.3 Proteção de menores em clubes e atividades

As migrações de clubes e membros observadas definem associação de utilizador, estado, líderes e permissões por organização. Nos ficheiros centrais inspecionados não foi identificado um registo estruturado de encarregado de educação, consentimento parental verificável ou autorização por atividade.

A regra de proteção já consta dos documentos de governação, mas a existência dessa regra documental não comprova que o fluxo esteja implementado.

**Decisão:** tratar esta lacuna como bloqueio de segurança antes de alargar a inscrição e comunicação de menores.

Extensão mínima a desenhar:
- associação verificada do menor ao encarregado de educação, sem presumir relação por nome;
- consentimento versionado por finalidade (inscrição, deslocação, imagem/multimédia, emergência e contacto);
- validade, retirada, responsável pela verificação e evidência mínima;
- autorização específica de atividade quando aplicável;
- comunicação adulto-menor supervisionada, com regras de dupla supervisão e registo;
- separação de dados de proteção dos perfis sociais e relatórios gerais;
- testes negativos para impedir inscrição, exposição ou participação quando falta autorização obrigatória.

Não alterar nem remover os fluxos de clubes existentes. Acrescentar controlos e fazer migração compatível.

### 3.4 Recursos e conteúdo espiritual

O código já separa Bíblia, cânone adventista, lições da Escola Sabatina, devoção e crescimento. A carta de missão acrescenta a orientação das Três Mensagens Angélicas e do Salmo 125; não exige um novo motor de conteúdo.

**Decisão:** incorporar essa orientação no catálogo/editorial existente. Cada recurso institucional deve conservar fonte, autoridade emissora, idioma, versão, data, direitos e estado editorial. A IA deve distinguir Escritura, crença oficial, interpretação e aplicação, e abster-se quando não houver fonte suficiente.

### 3.5 Conteúdo canónico das 28 Crenças e das Três Mensagens Angélicas

O repositório já tem a tabela `spiritual_adventist_canonical_content`, API de leitura, serviço de fontes e página `/adventist-canon`. A página apresenta explicitamente um estado vazio quando não recebe registos canónicos. O ficheiro local `apps/web/data/knowledge/beliefs/fundamental-beliefs.ts` contém apenas a crença n.º 20 (O Sábado), pelo que não constitui um catálogo completo das 28 crenças.

A página oficial da Divisão Sul-Americana lista as 28 crenças e disponibiliza uma página própria para cada uma. A Conferência Geral publica a declaração oficial da missão, que associa a missão de fazer discípulos ao evangelho eterno das Três Mensagens Angélicas (Apocalipse 14:6–12).

**Decisão:** completar o repositório canónico existente, sem criar uma segunda biblioteca. Antes de inserir conteúdo, a implementação deve:
- permitir múltiplos registos do mesmo tipo e idioma para uma única fonte, através de uma chave de conteúdo estável;
- registar as 28 crenças com títulos oficiais em português, resumos originais e concisos, referências bíblicas verificadas e ligações para as páginas oficiais individuais;
- registar as três mensagens como entradas distintas, com Apocalipse 14:6–7, 14:8 e 14:9–12, mais uma entrada de enquadramento para a missão da Igreja;
- preservar fonte, autoridade, idioma, direitos, versão e estado editorial;
- testar que a API devolve os 28 registos, que não existem duplicados e que a IA consegue recuperar cada crença e mensagem com referências;
- não apresentar resumos gerados como texto oficial da Igreja.

Não aplicar a migração de conteúdo à produção enquanto a reconciliação histórica do Frame não estiver concluída e a sequência tiver sido validada.

## 4. Ordem de execução recomendada

1. **Concluir a reconciliação de migrações Frame.** O CI verde valida testes do repositório; não prova que o ledger de produção esteja reconciliado. Não executar migrações de produção nem reparar o ledger até existir correspondência forense e plano aprovado.
2. **Fechar proteção de menores.** Rever RLS, inscrição, autorização parental, comunicação, mídia e retenção. Acrescentar testes de acesso negado e de consentimento ausente/retirado.
3. **Completar o cuidado privado.** Reutilizar identidade, autenticação e mecanismos de consentimento existentes; acrescentar apenas o fluxo privado e o painel operacional real.
4. **Construir Serviço à Comunidade.** Novo domínio por lacuna confirmada, com projetos, voluntariado, necessidades, apoio entregue e auditoria. A interface deve usar linguagem humana e neutra, sem expor siglas institucionais como nome de produto. Não misturar com finanças ou dados sociais.
5. **Integrar a missão no conteúdo e na experiência.** Expandir o catálogo e os percursos existentes, sem criar uma segunda biblioteca bíblica, segundo feed ou segundo módulo de ministérios.
6. **Validar ponta a ponta.** Testes de API, RLS, multi-organização, concorrência, acessibilidade, dispositivos móveis, redes fracas e fluxos reais.

## 5. Critérios globais de aceitação

- Nenhuma funcionalidade existente é removida ou substituída.
- Nenhuma tabela, serviço, endpoint ou fluxo equivalente é criado em duplicado.
- Dados de membros, RESA, beneficiários, menores e pedidos privados permanecem separados por finalidade e autorização.
- Toda a operação sensível é validada no backend e na base de dados.
- A repetição de pedidos não cria duplicados; operações críticas são idempotentes.
- Toda a alteração de esquema tem migração aditiva, recuperação e testes de regressão.
- Não se afirma que uma capacidade está operacional sem evidência de API, persistência, autorização, testes e validação no ambiente correspondente.
- Não se aplicam alterações à produção enquanto a divergência histórica do Frame não estiver reconciliada.

## 6. Evidência relacionada

- `documentation/ZION_RESA_DISCIPLESHIP_PRODUCT_STANDARD.md`
- `docs/architecture/AI_SPIRITUAL_INTELLIGENCE_AND_CHURCH_INSIGHTS.md`
- `docs/ministry/iasd-ministry-governance-standard.md`
- `docs/product/enterprise-capability-lightweight-roadmap.md`
- `docs/product/resa-social-vs-institutional-delivery-baseline.md`
- `docs/product/zion-resa-institutional-circulars.md`
- `docs/admin-departments-audit-2026-10-15.md`
- `apps/api/src/spiritual/spiritual.module.ts`
- `apps/api/src/spiritual/youth/`
- `apps/api/src/spiritual/ministry/department-operations.service.ts`
- `apps/api/src/resa/application/resa-operational.service.ts`
- `apps/web/components/pastoral/PastoralDashboard.tsx`

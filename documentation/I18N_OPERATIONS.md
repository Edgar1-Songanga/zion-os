# ZION OS — internacionalização e tradução

## Comportamento do locale

- `zion.locale` guarda a escolha local do utilizador; um locale inválido é ignorado.
- `document.documentElement.lang` e `dir` são atualizados na mudança (árabe usa RTL).
- Os catálogos estáticos são carregados localmente. A seleção do idioma não depende de rede, sessão, API ou modelo de tradução.
- A cobertura de cada catálogo é independente: a existência de um ficheiro e a sua importação não significam que todas as mensagens estejam traduzidas.
- O script `node apps/web/scripts/check-i18n-catalogs.mjs` valida a estrutura, o JSON, o registo de locales e a integridade das chaves. Também apresenta, por idioma, as chaves em falta e correspondências exatas com inglês/pt-AO.
- Para exigir cobertura de todas as chaves em todos os idiomas, executar `node apps/web/scripts/check-i18n-catalogs.mjs --strict`. Este modo deve ser usado antes de promover um catálogo para estado completo.
- Correspondência diferente do inglês e do português não prova que uma tradução esteja correta. O relatório chama a esses valores "candidatos distintos", nunca "traduções aprovadas".
- O exportador de revisão distingue explicitamente `temporary_pt_ao_fallback`, `temporary_en_fallback`, `existing_unreviewed` e `missing`. Assim, valores ingleses herdados não são confundidos com traduções existentes, e a revisão pode priorizar ambos os tipos de fallback.
- Texto literal em páginas/componentes ainda não internacionalizados permanece na língua de origem e deve ser migrado gradualmente para chaves de mensagem.

## Estado e qualidade linguística

A qualidade tem três dimensões que não devem ser confundidas:

1. **Integridade técnica:** JSON válido, ficheiro registado, chaves reconhecidas e sem entradas inesperadas.
2. **Cobertura:** proporção de mensagens com valor preenchido, com identificação explícita das chaves em falta e dos valores iguais ao inglês ou ao pt-AO.
3. **Validação linguística:** naturalidade, gramática, ortografia, terminologia e adequação cultural confirmadas por falantes competentes da variedade indicada.

Um catálogo pode passar a validação estrutural e continuar incompleto ou linguisticamente não revisto. Os idiomas Beta não devem ser apresentados como completos apenas porque o ficheiro existe. Quando ainda não existir tradução confirmada, preencher a chave com o valor correspondente de `pt-AO` como fallback provisório explícito. Isto garante uma interface utilizável e cobertura estrutural sem apresentar o texto como tradução africana. O estado deve permanecer pendente de revisão linguística.

## Variedades Oshiwambo e Oshikwanyama

- **Oshiwambo** é uma designação abrangente para variedades relacionadas; não deve ser tratada como sinónimo de Oshikwanyama.
- **Oshikwanyama / Kwanyama** tem catálogo próprio no locale `kj`. O locale `osh` permanece uma designação abrangente até a variedade e a norma efetivamente usadas no catálogo serem identificadas e documentadas. Não converter automaticamente `osh` em Oshindonga nem copiar conteúdo de `kj` para esse catálogo.
- Há diferenças documentadas entre convenções de escrita usadas em Angola e na Namíbia, sobretudo na escrita conjunta ou separada de elementos verbais. A investigação de Edward T. Shikesho, publicada no *Journal of the University of Namibia Language Centre* (2021), descreve a divergência e recomenda trabalho conjunto para uma ortografia comum. O produto deve registar a norma de cada conteúdo e não misturar variantes silenciosamente.
- A referência pedagógica *Hai ti! A Beginner's Guide to Oshikwanyama* (Peace Corps Namibia, 2004) está identificada com licença CC BY-SA no repositório da Universidade de Helsínquia. Respeitar a licença, atribuição e obrigações de partilha pela mesma licença ao reutilizar material derivado.
- Dicionários comerciais e materiais escolares da Namíbia podem servir como fontes de consulta, mas a sua existência num catálogo bibliográfico não concede autorização para copiar ou incorporar o conteúdo integral. Registar fonte, edição, página/entrada quando aplicável e direitos de utilização.

## Referências linguísticas de trabalho

- Shikesho, Edward T. (2021). "Towards a common Oshikwanyama official orthography for Namibia and Angola: The way forward on the conjunctive and disjunctive writing systems of Oshikwanyama." *JULACE*, 5(2), 1–11. https://doi.org/10.32642/julace.v5i2.1530
- Crane, Thera Marie; Lindgren-Streicher, Karl; Wingo, Andy (2004). *Hai ti! A Beginner's Guide to Oshikwanyama*. US Peace Corps, Namibia. https://researchportal.helsinki.fi/en/publications/hai-ti-a-beginners-guide-to-oshikwanyama/
- O catálogo da Namibia Publishing House lista recursos distintos para Oshikwanyama e Oshindonga; usar cada obra apenas para a variedade indicada e respeitar os direitos editoriais.

## Tradução de conteúdo dinâmico

Texto que vem de conteúdos, lições ou dados de API usa `translateText`/`LocalizedText` e é uma capacidade distinta dos rótulos offline. Requer utilizador autenticado, `NEXT_PUBLIC_ZION_API_URL` no frontend e, no projeto Vercel da API, `AI_GATEWAY_API_KEY` e `TRANSLATION_MODEL` (opcionalmente `AI_GATEWAY_ENDPOINT`). Estas dependências não são necessárias para a interface estática e não devem ser ativadas por defeito. O percurso gratuito/offline permanece o padrão; não adicionar serviços pagos, chaves ou chamadas metered sem decisão explícita.

O endpoint batch usa uma única conclusão estruturada para até 50 itens, verifica IDs e rejeita respostas incompletas/duplicadas. Não deve ser invocado uma vez por rótulo em cada carregamento. As chaves de acesso ao modelo permanecem exclusivamente no backend e nunca devem ser adicionadas ao frontend.

## Conteúdo espiritual e sensível

Uma revisão por falantes competentes é obrigatória antes de promover traduções africanas de menor disponibilidade de dados e textos de elevada sensibilidade espiritual, jurídica ou institucional. Não usar tradução automática para alterar o texto canónico das Escrituras, declarações doutrinárias ou políticas institucionais.

## Explicit language scope for the four African catalogues

The product language scope is:

- `umb`: Umbundu.
- `kmb`: Kimbundu.
- `osh`: Oshiwambo. Do not relabel or silently replace this catalogue with Oshindonga.
- `kj`: Oshikwanyama.

Oshindonga is explicitly outside the requested scope. Oshiwambo must not be treated as a synonym for Oshindonga or Oshikwanyama, and the `osh` catalogue must not be populated by copying strings from either of those varieties. Where the intended Oshiwambo variety or an appropriate Angolan usage cannot be established from reliable sources and competent review, populate the key with the exact `pt-AO` value as an explicit interim fallback. Do not invent a translation, do not copy across varieties without evidence, and do not report the fallback as linguistically complete.

All four African catalogues are kept structurally complete at 536/536 keys. For every key without a supported translation, the exact `pt-AO` source value is used as an interim fallback; existing researched candidates are preserved. This is a continuity measure, not a claim of translation. Production linguistic approval requires review of the actual strings by competent speakers, including terminology, spelling, grammar, consistency, and UI context.

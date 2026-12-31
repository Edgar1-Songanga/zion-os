"use client";

import { createClient } from "@/lib/supabase/client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ZION_TRANSLATION_CATALOGS } from "./catalogs";

export const ZION_LOCALES = [
  "pt-AO", "pt-PT", "en", "fr", "es", "de", "it", "zh", "ar", "sw",
  "af", "osh", "umb", "kmb", "kg", "cjk", "nyk", "lue", "mck", "kj", "ln", "am", "yo", "ha", "zu", "xh", "pov", "rw", "fuf", "mnk",
] as const;

export type ZionLocale = (typeof ZION_LOCALES)[number];

export const ZION_LOCALE_LABELS: Record<ZionLocale, string> = {
  "pt-AO": "Português (Angola)",
  "pt-PT": "Português (Portugal)",
  en: "English",
  fr: "Français",
  es: "Español",
  de: "Deutsch",
  it: "Italiano",
  zh: "中文",
  ar: "العربية",
  sw: "Kiswahili",
  af: "Afrikaans",
  osh: "Oshiwambo · Beta",
  umb: "Umbundu · Beta",
  kmb: "Kimbundu · Beta",
  ln: "Lingála",
  am: "አማርኛ",
  yo: "Yorùbá",
  ha: "Hausa",
  zu: "isiZulu",
  xh: "isiXhosa",
  pov: "Kriol (Guiné-Bissau) · Beta",
  rw: "Ikinyarwanda · Beta",
  fuf: "Pulaar / Fula · Beta",
  mnk: "Mandinka · Beta",
  kg: "Kikongo · Beta",
  cjk: "Cokwe · Beta",
  nyk: "Olunyaneka · Beta",
  lue: "Luvale · Beta",
  mck: "Mbunda · Beta",
  kj: "Oshikwanyama / Kwanyama · Beta",
};

const SOURCE_LOCALE: ZionLocale = "pt-AO";
const STORAGE_KEY = "zion.locale";
const CACHE_KEY = "zion.translation.shell.v1";
// Paid/hosted machine translation is opt-in. The default product path uses
// bundled, reviewed catalogs and never calls a metered translation provider.
const ENABLE_EXTERNAL_TRANSLATION = process.env.NEXT_PUBLIC_ZION_TRANSLATION_RUNTIME === "true";
const COUNTRY_DEFAULT_LOCALE: Record<string, ZionLocale> = {
  AO: "pt-AO", PT: "pt-PT", BR: "pt-PT", MZ: "pt-AO", CV: "pt-AO", GW: "pov", ST: "pt-AO",
  GB: "en", US: "en", CA: "en", AU: "en", NZ: "en", IE: "en",
  FR: "fr", BE: "fr", SN: "fr", CI: "fr", CD: "fr", CG: "fr", CM: "fr", GA: "fr", ML: "fr", NE: "fr", BF: "fr", TG: "fr", BJ: "fr", GN: "fr", TD: "fr", CF: "fr", DJ: "fr", MG: "fr", BI: "fr",
  ES: "es", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es",
  DE: "de", AT: "de", CH: "de",
  IT: "it",
  CN: "zh", TW: "zh", SG: "zh",
  SA: "ar", EG: "ar", MA: "ar", DZ: "ar", TN: "ar", AE: "ar", QA: "ar", KW: "ar", JO: "ar", LB: "ar", IQ: "ar",
  KE: "sw", TZ: "sw", RW: "rw",
  NA: "en", ZA: "en",
  ET: "am",
  NG: "en",
};


const sourceStrings = {
  brandDescription: "Ecossistema Digital Adventista Global",
  administrator: "Administrador",
  language: "Idioma",
  search: "Pesquisar pessoas, grupos e conteúdos",
  selectLanguage: "Selecionar idioma",
  core: "NÚCLEO",
  dashboard: "Painel",
  resa: "RESA",
  spiritualExperience: "EXPERIÊNCIA ESPIRITUAL",
  spiritualVision: "Visão espiritual",
  bibleEngine: "Bible Engine",
  prayer: "Oração",
  devotion: "Devoção",
  spiritualGrowth: "Crescimento espiritual",
  sabbathSchool: "Escola Sabatina",
  adventistSources: "Fontes Adventistas",
  ministry: "Ministry",
  spiritualChat: "Spiritual Chat",
  communities: "Communities",
  organization: "ORGANIZAÇÃO",
  administration: "Administração",
  finance: "Finanças",
  humanResources: "Recursos Humanos",
  payroll: "Payroll",
  reports: "Relatórios",
  globalDigitalEcosystem: "Ecossistema Digital Global",
  globalAdministrator: "Administrador Global",
  spiritualLayer: "Camada Espiritual",
  spiritualExperienceTitle: "Experiência Espiritual",
  spiritualExperienceDescription: "Um ponto de entrada único para os motores espirituais do ZION. A experiência organiza os serviços existentes sem substituir os seus motores, fontes ou regras de domínio.",
  scripture: "Escrituras",
  study: "Estudo",
  growth: "Crescimento",
  canon: "Cânone",
  ai: "IA",
  growthCommunity: "Crescimento e Comunidade",
  open: "Abrir",
  engineAvailable: "Motor existente · experiência disponível",
  apiIntegrated: "API integrada · experiência disponível",
  contentRepository: "API integrada · conteúdo depende do repositório",
  experienceAvailable: "Experiência disponível",
  spiritualIntegrity: "Integridade da experiência",
  spiritualIntegrityDescription: "O ZION não preenche lacunas com dados espirituais fictícios. Quando um motor tem API mas ainda não tem provider ou repositório de produção, essa condição é comunicada de forma explícita.",
  gamification: "Progressão ZION",
  bibleEngineDescription: "Pesquisa, estudo e descoberta estruturada das Escrituras.",
  prayerDescription: "Pedidos, intercessão e acompanhamento de respostas em comunidade.",
  devotionDescription: "Registo real de estudo, reflexão e oração associado à conta.",
  spiritualGrowthDescription: "Linha factual de eventos espirituais e áreas de crescimento.",
  sabbathSchoolDescription: "Lições, referências bíblicas e continuidade de estudo.",
  adventistSourcesDescription: "Fontes com proveniência, autoridade e separação entre conteúdo e IA.",
  ministryDescription: "Contexto e estruturas ministeriais institucionais.",
  gamificationDescription: "Pontuação factual, progressão e convites baseados em atividade real.",
  spiritualChatDescription: "Assistência para estudo e crescimento espiritual, sem substituir as fontes.",
  resaNetwork: "Rede global · fé · comunidade · futuro",
  resaSocialExperience: "Experiência social",
  resaDescription: "Um espaço global onde espiritualidade, pessoas, serviço e tecnologia se encontram numa experiência digital viva.",
  explore: "Explorar", communitiesAction: "Comunidades", live: "Ao vivo", visualStage: "Palco visual", resaVisualArea: "Área visual principal do RESA",
  now: "Agora", communityWall: "Mural da comunidade", refresh: "Atualizar", refreshing: "A atualizar…",
  feedLoadError: "Não foi possível carregar o feed.", wallUpdateError: "Não foi possível atualizar o mural.", tryAgain: "Tentar novamente",
  emptyWallTitle: "O mural está à espera da primeira publicação", emptyWallDescription: "Partilhe uma reflexão, uma oração ou um testemunho para iniciar a conversa.",
  yourPresence: "A sua presença", authenticatedAccount: "Conta autenticada", activeResaIdentity: "Identidade RESA ativa", connectedGlobalNetwork: "Ligado à rede global",
  discover: "Descobrir", networkActivity: "Atividade da rede", exploreResa: "Explorar RESA", networkPost: "Publicação da rede", emptyDiscovery: "Ainda não existem conteúdos públicos para descobrir.",
  compatibleMedia: "Selecione uma imagem ou vídeo compatível.",
  mediaTooLarge: "O ficheiro excede o limite de 50 MB.",
  sessionUnavailable: "A sessão autenticada não está disponível.",
  publishError: "Não foi possível publicar. Tente novamente.",
  share: "Partilhar",
  sharePrompt: "O que gostaria de partilhar com a comunidade?",
  globalCommunity: "Comunidade global",
  sharePlaceholder: "Partilhe uma reflexão, oração, testemunho ou estudo bíblico…",
  previewPublication: "Pré-visualização da publicação",
  publishing: "A publicar…",
  publish: "Publicar",
  publicationOnResa: "Publicação no RESA",
  copied: "Ligação copiada.",
  copyPrompt: "Copiar ligação da publicação",
  shareWindowOpened: "Janela de partilha aberta.",
  openConversation: "Abrir conversa",
  resaProfile: "Perfil RESA",
  publishedOnResa: "Publicado no RESA",
  message: "Mensagem",
  call: "Chamada",
  liked: "Gostou",
  like: "Gostar",
  saving: "A guardar…",
  loading: "A carregar…",
  resetting: "A repor…",
  save: "Guardar",
  reposting: "A republicar…",
  repost: "Republicar",
  sharePublication: "Partilhar publicação",
  shareBeyondResa: "Partilhar fora do RESA",
  moreOptions: "Mais opções",
  cannotCopy: "Não foi possível copiar a ligação.",
  copyLink: "Copiar ligação",
  commentPlaceholder: "Escreva um comentário…",
  dashEyebrow: "ZION OS · A TUA JORNADA",
  dashHeroTitle: "Um lugar para aprender, pertencer e crescer.",
  dashHeroDescription: "Encontra inspiração nas Escrituras, aprende ao teu ritmo e transforma boas ideias em gestos concretos na tua vida e comunidade.",
  dashStartBible: "Começar uma jornada bíblica",
  dashDiscoverCommunity: "Descobrir a comunidade",
  dashBenefitLearn: "Aprende com contexto e referências",
  dashBenefitPace: "Avança ao teu próprio ritmo",
  dashBenefitCommunity: "Cresce em comunidade",
  dashNextStep: "Um próximo passo possível",
  dashAttentionTitle: "Pensa no que merece ocupar a tua atenção.",
  dashReading: "Leitura sugerida:",
  dashReadingPrompt: "Lê a passagem com calma e pergunta a ti próprio: que pensamento bom posso alimentar e pôr em prática hoje?",
  dashOpenBibleEngine: "Abrir o Bible Engine",
  dashManyPaths: "Uma experiência, muitos caminhos",
  dashFaithCommunity: "A tua fé também cresce em comunidade.",
  dashShareCommunity: "Partilha uma reflexão, acompanha uma conversa ou encontra um espaço onde possas aprender com outras pessoas.",
  dashEnterCommunity: "Entrar na comunidade",
  dashExploreZion: "Explora a ZION",
  dashChooseNext: "Escolhe o teu próximo passo.",
  dashNoRush: "Não precisas de fazer tudo hoje. Escolhe aquilo que é útil para ti neste momento.",
  dashLearn: "APRENDER",
  dashLearnDesc: "Explora as Escrituras, responde a perguntas e consolida o que aprendeste.",
  dashContinue: "Continuar a jornada",
  dashReflect: "REFLETIR",
  dashDevotion: "Estudo e devoção",
  dashDevotionDesc: "Reserva um momento para ler, refletir e registar o que levas contigo.",
  dashOpenDevotion: "Abrir devoção",
  dashBelong: "PERTENCER",
  dashCommunity: "Comunidade",
  dashCommunityDesc: "Descobre conversas, partilha experiências e cresce com outras pessoas.",
  dashFindCommunity: "Encontrar comunidade",
  dashPray: "ORAR",
  dashPrayer: "Oração",
  dashPrayerDesc: "Encontra um espaço para pedidos de oração, intercessão e apoio mútuo.",
  dashPrayerAction: "Entrar no espaço de oração",
  dashStudyTogether: "ESTUDAR EM CONJUNTO",
  dashSabbath: "Escola Sabatina",
  dashSabbathDesc: "Aprofunda temas bíblicos e acompanha a aprendizagem em comunidade.",
  dashExploreStudies: "Explorar estudos",
  dashGrow: "CRESCER",
  dashJourney: "Jornada espiritual",
  dashJourneyDesc: "Consulta os espaços de acompanhamento e reflexão da tua caminhada.",
  dashViewJourney: "Ver jornada",
  dashClosing: "A tua jornada não é uma corrida. Avança ao teu ritmo e leva contigo aquilo que faz sentido.",
  topRoleGlobal: "Administrador Global",
  topRoleInstitution: "Membro institucional",
  topRoleMember: "Membro ZION",
  topRoleSetup: "Perfil institucional por configurar",
  topQuickDashboard: "Painel principal",
  topQuickDashboardDesc: "Visão geral da organização",
  topQuickResa: "Comunidade RESA",
  topQuickResaDesc: "Publicações e comunidade",
  topQuickBible: "Motor de Estudo Bíblico",
  topQuickBibleDesc: "Pesquisa e estudo das Escrituras",
  topQuickSabbath: "Escola Sabatina",
  topQuickSabbathDesc: "Lições, classes e actividades",
  topQuickDevotion: "Devoção diária",
  topQuickDevotionDesc: "Leitura e reflexão espiritual",
  topQuickGrowth: "Crescimento espiritual",
  topQuickGrowthDesc: "Desafios e progresso espiritual",
  topQuickExperience: "Experiência espiritual",
  topQuickExperienceDesc: "Registos de vida espiritual",
  topQuickSources: "Fontes Adventistas",
  topQuickSourcesDesc: "Biblioteca de referências",
  topQuickAssistant: "Assistente espiritual",
  topQuickAssistantDesc: "Conversa e orientação bíblica",
  topQuickProfile: "O meu perfil",
  topQuickProfileDesc: "Dados e identidade pessoal",
  topQuickAccount: "Conta e segurança",
  topQuickAccountDesc: "Sessão e protecção da conta",
  topQuickAdmin: "Administração global",
  topQuickAdminDesc: "Controlo institucional global",
  topQuickVerify: "Verificação de contas",
  topQuickVerifyDesc: "Revisão de perfis e documentos",
  topQuickChurch: "Administração da igreja",
  topQuickChurchDesc: "Estrutura e gestão da organização",
  topQuickMinistries: "Ministérios e departamentos",
  topQuickMinistriesDesc: "Gestão dos ministérios locais",
  topQuickYouth: "Ministério Jovem",
  topQuickYouthDesc: "Clubes, actividades e operações juvenis",
  topQuickStewardship: "Mordomia Cristã",
  topQuickStewardshipDesc: "Recursos e participação",
  topQuickSecretariat: "Secretaria",
  topQuickSecretariatDesc: "Membros e registos institucionais",
  topQuickFinance: "Finanças",
  topQuickFinanceDesc: "Gestão financeira",
  topQuickHR: "Recursos humanos",
  topQuickHRDesc: "Gestão de pessoas",
  topQuickPayroll: "Processamento salarial",
  topQuickPayrollDesc: "Folha de salários",
  topQuickReports: "Relatórios",
  topQuickReportsDesc: "Relatórios institucionais",
  topSearchOpen: "Abrir pesquisa e acesso rápido",
  topSearch: "Pesquisar",
  topSearchPlaceholder: "Pesquisar módulos e páginas…",
  topSearchLabel: "Pesquisar módulos e páginas",
  topCloseSearch: "Fechar pesquisa",
  topResults: "Resultados",
  topQuickAccess: "Acesso rápido",
  topNoResults: "Nenhum módulo corresponde à pesquisa.",
  topPermissionHint: "Os acessos continuam sujeitos às permissões da conta.",
  topEnterOpen: "Enter para abrir",
  topAccountFallback: "Conta ZION",
  topSessionUnknown: "Sessão não identificada",
  topOrganization: "Organização",
  topVerified: "Perfil verificado",
  topUnverified: "Perfil não verificado",
  topEmailConfirmed: "Email confirmado",
  topEmailPending: "Email por confirmar",
  topSignoutError: "Não foi possível terminar a sessão. Tente novamente.",
  topAuthError: "O serviço de autenticação não respondeu. Verifique a ligação e tente novamente.",
  topCloseNav: "Fechar navegação",
  topOpenNav: "Abrir navegação",
  topExpandNav: "Expandir navegação",
  topCollapseNav: "Recolher navegação",
  adminGrowth: "Crescimento da plataforma",
  adminRegistrations14: "Novos registos · últimos 14 dias",
  adminRealData: "Dados reais",
  adminChartLabel: "Gráfico de novos registos nos últimos 14 dias",
  adminNoGrowth: "Ainda não existem registos suficientes para apresentar a evolução.",
  adminControlDescription: "Centro de comando da plataforma. Acompanhe utilizadores, instituições, actividade e operações administrativas num único espaço.",
  adminSuperAdmin: "Super Admin",
  adminGlobalEnvironment: "Ambiente de controlo global",
  adminDbConnected: "Ligado à base de dados",
  adminDbUnavailable: "Ligação de dados indisponível",
  adminUpdated: "Actualizado",
  adminQuickAccess: "Acesso rápido",
  adminOperations: "Operações administrativas",
  adminNewAccounts: "Novas contas",
  adminRecentRegistrations: "Registos recentes",
  adminMostRecent: "mais recentes",
  adminNoAccounts: "Ainda não existem contas registadas.",
  adminTraceability: "Rastreabilidade",
  adminActivity: "Actividade administrativa",
  adminOperation: "Operação",
  adminSystem: "Sistema",
  adminNoAudit: "Ainda não existem operações no registo de auditoria.",
  adminPlatformControl: "ZION OS · Controlo de plataforma",
  adminDbIndicators: "Indicadores obtidos directamente da base de dados",
  adminNoRealData: "Sem dados apresentados como reais enquanto a ligação não estiver validada",
  usersHeading: "Utilizadores da plataforma",
  usersIntro: "Consulta os perfis registados, acompanha o estado de verificação e encaminha operações de segurança para os fluxos administrativos existentes.",
  usersDirectory: "Directório global",
  usersRegistered: "Perfis registados",
  usersSearchPlaceholder: "Pesquisar nome ou UUID",
  usersSearchLabel: "Pesquisar utilizadores",
  usersFilterLabel: "Filtrar por verificação",
  usersFounder: "Fundador",
  usersNoMatch: "Nenhum utilizador corresponde aos filtros.",
  usersUnavailable: "Não existem perfis para apresentar ou os dados ainda não estão acessíveis.",
  usersPrivacy: "Esta lista utiliza os perfis da base de dados ZION. Não apresenta e-mails nem dados de autenticação sensíveis. As restrições são executadas pelo serviço de moderação e ficam sujeitas a fundamentação e auditoria.",
  resaBack: "Voltar ao portal ZION OS",
  resaMoving: "A rede está em movimento",
  resaHeroLead: "A tua comunidade.",
  resaHeroAccent: "Em conexão.",
  resaHeroDescription: "Descobre ideias, acompanha pessoas e participa em conversas que aproximam a comunidade.",
  resaVideoShort: "Vídeo curto",
  resaFindPeople: "Encontra pessoas",
  resaJoinLive: "Participa em directo",
  resaUpcoming: "O que vem a seguir",
  resaSpiritualForAll: "Assistência espiritual para todos",
  resaMeetAlpha: "Conhece o ALPHA",
  resaAlphaDescription: "O teu guia espiritual com IA: explora a Bíblia, esclarece dúvidas e constrói um percurso de crescimento. Disponível para todos os utilizadores autenticados, sem exigir pertença a uma organização.",
  resaWallLabel: "Mural RESA",
  resaDiscover: "Descobrir no RESA",
  resaFaithSpace: "Espaço de fé",
  resaGrowCommunity: "Crescer em comunidade",
  resaGrowDescription: "Estudo bíblico, serviço e iniciativas da igreja, ligados ao ZION.",
  resaOpenSabbath: "Abrir Escola Sabatina",
  feedType: "Tipo de feed",
  feedForYou: "Para si",
  feedFollowing: "A seguir",
  feedLatest: "Mais recentes",
  feedOptions: "Opções do mural",
  feedResetMemory: "Reiniciar memória do feed",
  feedLoadingMore: "A carregar…",
  feedLoadMore: "Carregar mais publicações",
  feedComment: "Comentar",
  feedShare: "Partilhar",
  feedMorePostOptions: "Mais opções da publicação",
  feedAlreadyReposted: "Republicado",
  feedRemoveSaved: "Remover dos guardados",
  feedCopyLink: "Copiar ligação",
  feedEditPost: "Editar publicação",
  feedDeletePost: "Apagar publicação",
  feedDeleting: "A apagar…",
  feedReportPost: "Denunciar publicação",
  feedOptionalTitle: "Título (opcional)",
  feedPostText: "Texto da publicação",
  feedCancel: "Cancelar",
  feedSavingChanges: "A guardar…",
  feedSaveChanges: "Guardar alterações",
  feedReportPrivate: "A denúncia é privada e será analisada pela equipa de moderação.",
  feedReason: "Motivo",
  feedAdditionalContext: "Contexto adicional (opcional)",
  feedSending: "A enviar…",
  feedSendReport: "Enviar denúncia",
  feedReplyingTo: "A responder a",
  feedCancelReply: "Cancelar resposta",
  feedWriteReply: "Escrever uma resposta",
  feedWriteComment: "Escrever um comentário",
  feedReplyPlaceholder: "Escreve a tua resposta…",
  feedSend: "Enviar",
  feedVerifiedAccount: "Conta verificada pelo ZION",
  feedFounder: "Fundador",
  feedReply: "Responder",
  feedInstitution: "Instituição",
  feedEdited: "Editada",
  feedDay: "Dia:",
  feedDayByChurch: "Dia definido pela igreja",
  feedTime: "Hora:",
  feedLocation: "Local:",
  feedStart: "Início:",
  feedEnd: "Fim:",
  feedManagedZion: "Gerido no ZION",
  financeHeading: "Finanças",
  financeIntro: "Plano de contas, livro diário e lançamentos de dupla entrada com validação de equilíbrio e moeda.",
  financeContributions: "Contribuições",
  financeTreasury: "Tesouraria",
  financeAddAccount: "Adicionar conta ao plano",
  financePermission: "A permissão Finance Manager é necessária para guardar contas.",
  financeCode: "Código (ex.: 1000)",
  financeAccountName: "Nome da conta",
  financeCurrency: "Moeda (AOA)",
  financeCreateAccount: "Criar conta",
  financeBalancedEntry: "Novo lançamento equilibrado",
  financeBalancedDescription: "Um débito e um crédito em contas ativas da mesma organização/moeda; a gravação é transacional.",
  financeDescription: "Descrição",
  financeAmount: "Valor",
  financeDebit: "Conta de débito",
  financeCredit: "Conta de crédito",
  financePublishEntry: "Publicar lançamento",
  financeTwoAccounts: "Registe pelo menos duas contas ativas antes de criar um lançamento.",
  financeChart: "Plano de contas",
  financeNoAccounts: "Nenhuma conta configurada. Adicione as contas necessárias acima.",
  financeLedger: "Livro diário",
  financeNoEntries: "Nenhum lançamento registado.",
  hrHeading: "Recursos Humanos",
  hrIntro: "Colaboradores, vínculos e férias. Os registos pessoais são protegidos pelo acesso hierárquico da organização.",
  hrInstitutionalAdmin: "Este módulo é administrado ao nível da Missão/Associação, União, Divisão ou Associação Geral. Igrejas locais não têm este módulo.",
  hrSelectOrg: "Selecione uma organização institucional elegível. Se não tiver acesso a nenhuma, contacte o administrador da sua estrutura.",
  hrRegisterEmployee: "Registar colaborador",
  hrSensitiveData: "Não inclua identificadores nacionais ou dados bancários nesta ficha inicial. Requer permissão HR Manager.",
  hrEmployeeNumber: "N.º de colaborador",
  hrLegalName: "Nome legal",
  hrLegalSurname: "Apelido legal",
  hrJobTitle: "Cargo",
  hrHireDate: "Data de admissão",
  hrWorkEmail: "Email profissional (opcional)",
  hrLeaveRequest: "Registar pedido de férias",
  hrLeavePending: "O pedido fica pendente; não aprova nem altera folha salarial automaticamente.",
  hrSelectEmployee: "Selecionar colaborador",
  hrAnnualLeave: "Férias anuais",
  hrSickLeave: "Doença",
  hrCreateRequest: "Registar pedido",
  hrEmployees: "Colaboradores",
  hrNoEmployees: "Nenhum colaborador encontrado.",
  hrAbsences: "Pedidos de ausência",
  hrNoAbsences: "Nenhum pedido de ausência registado.",
  reportsHeading: "Centro de relatórios",
  reportsIntro: "Uma visão consolidada dos registos operacionais da organização. Os indicadores são recolhidos dos dados existentes; informação em falta é identificada, nunca substituída por números fictícios.",
  reportsQueryStatus: "Estado da consulta",
  reportsRefresh: "Atualizar dados",
  reportsPrint: "Imprimir / guardar PDF",
  reportsParticipation: "Participação e liderança",
  reportsMetricsDesc: "Métricas operacionais que complementam — sem repetir — os indicadores institucionais acima.",
  reportsAvailable: "Registos disponíveis",
  reportsYouth: "Ministério Jovem",
  reportsYouthActivities: "Atividades, participação e progressão",
  analyticsHeading: "Utilização do produto",
  analyticsIntro: "Actividade registada para a tua conta. Este painel mede utilização do produto; não representa os indicadores institucionais da Igreja.",
  analyticsEvents: "Eventos registados",
  analyticsUsage: "O que está a ser utilizado",
  analyticsNoEvents: "Ainda não há eventos disponíveis",
  analyticsNoEventsDesc: "Quando a actividade for registada, a distribuição aparecerá aqui.",
  notifHeading: "Preferências de notificações",
  notifIntro: "Controla os alertas, os tipos de atividade e os períodos em que preferes não ser interrompido.",
  notifActivity: "Atividade e alertas",
  notifEnabled: "Notificações ativadas",
  notifMuteTypes: "Tipos de atividade que queres silenciar",
  notifSoundVibration: "Som e vibração",
  notifSoundStyle: "Estilo do som de alerta",
  notifQuietStart: "Início do período silencioso",
  notifQuietEnd: "Fim do período silencioso",
  notifPush: "Notificações push",
  notifTransparency: "Transparência e segurança",
  notifSave: "Guardar preferências",
  notifAll: "Notificações",
  notifAllRead: "Marcar todas como lidas",
  notifEverythingOk: "Tudo em dia",
  notifSound: "Som das notificações",
  notifThisDevice: "Notificações neste dispositivo",
  notifMoreSettings: "Mais definições de notificações",
  notifNone: "Não há notificações.",
  secretariatHeading: "Secretaria",
  secretariatIntro: "Gestão do registo eclesiástico da organização, com controlo de acesso, histórico e prevenção de duplicados.",
  secretariatCurrentRecord: "Registo actual",
  secretariatMembersApi: "membros devolvidos pela API",
  secretariatIdentityReview: "Revisão de identidade · sem associação automática",
  secretariatPossibleMatches: "Possíveis registos correspondentes",
  secretariatIdentityReviewDesc: "A pesquisa encontrou correspondências exactas de nome e data de nascimento. Confirme a identidade através do procedimento institucional e dos documentos autorizados. Não crie um segundo registo nem una pessoas apenas com base nesta correspondência.",
  secretariatAssociationWarning: "A associação, correcção ou transferência deve ser decidida por um responsável com autorização nas organizações envolvidas e ficar registada em auditoria.",
  secretariatCloseResults: "Fechar resultados",
  secretariatEditRecord: "Editar registo",
  secretariatNewRecord: "Novo registo",
  secretariatMemberData: "Dados do membro",
  secretariatOfflineDraft: "Com ligação, os dados são enviados para a API autenticada. Sem ligação, apenas este rascunho elegível fica encriptado no dispositivo para sincronização posterior.",
  secretariatFirstName: "Nome próprio",
  secretariatSurname: "Apelido",
  secretariatMemberNumber: "N.º de membro",
  secretariatBirthDate: "Data de nascimento",
  secretariatBaptismDate: "Data de baptismo",
  secretariatJoinedDate: "Data de entrada",
  secretariatGender: "Sexo",
  secretariatPhone: "Telefone",
  secretariatEmail: "Email",
  secretariatStatus: "Estado",
  secretariatChurchMembers: "Membros da organização",
  secretariatSearchMembers: "Pesquisar membros",
  secretariatMemberSearchHint: "Nome, número, telefone ou email",
  secretariatFilterStatus: "Filtrar por estado",
  secretariatAllStatuses: "Todos os estados",
  secretariatNoMembers: "Não existem membros para os filtros seleccionados.",
  secretariatNoAccessMembers: "Não existem membros visíveis nesta organização ou a sessão não tem permissão para os consultar.",
  accountHeading: "Conta e segurança",
  accountIntro: "Credenciais e acesso pertencem à conta; informações pessoais pertencem ao perfil.",
  accountPrivacy: "Privacidade",
  accountPrivacyDesc: "Defina quem pode ver os seus dados de perfil.",
  accountSavePrivacy: "Guardar privacidade",
  accountEmailAccess: "Email de acesso",
  accountPassword: "Palavra-passe",
  accountChangeEmail: "Alterar email",
  accountUpdatePassword: "Atualizar palavra-passe",
  accountTwoFactor: "Autenticação de dois fatores (2FA)",
  profileUnavailable: "Perfil indisponível",
  profileUnavailableDesc: "Este perfil não está disponível para a sua conta.",
  profileBackResa: "Voltar ao RESA",
  profilePersonal: "Perfil pessoal",
  profileFollowing: "A seguir ✓",
  profileFollow: "Seguir perfil",
  profilePrivate: "Este perfil é privado. As publicações e os detalhes só serão apresentados depois de o pedido de seguimento ser aceite.",
  profileBlocked: "Bloqueaste este membro. As publicações e interacções entre as duas contas estão limitadas.",
  profileReactivate: "Reactivar publicações",
  profileMute: "Silenciar perfil",
  profileUnblock: "Desbloquear perfil",
  profileBlock: "Bloquear perfil",
  profileSections: "Secções do perfil",
  profileIdentity: "Identidade",
  profileAbout: "Sobre",
  profileNoBio: "Este membro ainda não adicionou uma biografia.",
  profileCountry: "País:",
  profileWall: "Mural pessoal",
  profilePhotos: "Fotografias",
  profileVideos: "Vídeos e momentos",
  profilePosts: "Publicações",
  profileReserved: "Conteúdo reservado",
  profileNoPhotos: "Ainda não há fotografias",
  profileNoVideos: "Ainda não há vídeos",
  profileNoPosts: "Ainda não existem publicações",
  profileFollowForAccess: "Segue este perfil para solicitar acesso.",
  profileContentWillAppear: "Quando forem partilhados conteúdos, aparecerão aqui.",
  ministryMissionPurpose: "Missão e propósito",
  ministryAreas: "Áreas de atuação",
  ministryTools: "Ferramentas relacionadas",
  ministryResources: "Recursos de apoio ao ministério",
  ministryToolsDesc: "Estas ligações dão acesso a ferramentas existentes no ZION OS. A ligação de navegação não significa que os dados ou relatórios do ministério já estejam sincronizados automaticamente com esses módulos; essa integração será validada e implementada por etapas.",
  ministryChurch: "Igreja / organização",
  ministryDistrict: "Distrito",
  ministryConference: "Conferência",
  ministryUnion: "União",
  ministryContentManagement: "Gestão do conteúdo",
  ministryEditProfile: "Editar perfil ministerial",
  ministryProfileSaveDesc: "As alterações são guardadas na base de dados e sujeitas às permissões de gestão da organização. A imagem deve ser um URL HTTPS; fotografias autorizadas podem substituir a imagem ilustrativa.",
  ministryDepartmentOps: "Operações departamentais · fase 2",
  ministryDepartmentDesc: "Funcionalidades específicas com acesso limitado por organização e departamento. A Secretaria e os registos de dízimos/ofertas não são alterados nem expostos por estes fluxos.",
  ministrySabbathSchool: "Escola Sabatina",
  ministryPersonal: "Ministério Pessoal",
  ministryRetentionDesc: "Não existe prazo predefinido. A política local aprovada determina o número de dias. Sem este registo, o sistema bloqueia a gravação de presenças/roster e contactos. Os registos ficam inacessíveis após expirar e são purgados na próxima consulta do módulo; não há processo de limpeza em segundo plano nesta fase.",
  ministryRetentionDays: "Dias de conservação",
  ministryPolicyReference: "Referência/nome da política aprovada",
  ministryRetentionConfirm: "Confirmo que sou responsável autorizado e que este prazo corresponde à política aprovada para esta organização.",
  ministrySaveRetention: "Guardar confirmação do prazo",
  ministryClassesUnits: "Turmas e unidades",
  ministryClassName: "Nome da turma",
  ministryMeetingDay: "Dia de reunião",
  ministryCreateClass: "Criar turma",
  ministryAssignTeacher: "Atribuir a minha conta como professor/a desta turma",
  ministryPublishClassCommunity: "Publicar esta turma no RESA para a comunidade consultar nome e horário",
  ministrySelectedClass: "Turma selecionada",
  ministrySelectMember: "Selecionar membro ativo…",
  ministryAssociateMember: "Associar membro",
  ministryNoRetention: "Sem membros associados ou a política de conservação ainda não está ativa.",
  orgSelectorLabel: "Organização",
  orgNoneEligible: "Sem nível institucional elegível",
  orgNoneAvailable: "Nenhuma organização disponível",
  orgHrPayrollScope: "Recursos Humanos e Payroll são geridos ao nível da Missão/Associação, União, Divisão ou Associação Geral.",
  orgLoadError: "Não foi possível carregar as organizações.",
  postAudienceLabel: "Quem pode ver esta publicação",
  postEveryone: "Todos",
  postFollowersOnly: "Apenas seguidores (sem media)",
  postMediaButton: "Imagem / vídeo",
  postRemoveMedia: "Remover media",
  navPrimary: "Principal",
  navSpiritualLife: "Estudo e vida espiritual",
  navMinistriesParticipation: "Ministérios e participação",
  navAdministrationSection: "Administração",
  navResaCommunity: "RESA — Comunidade",
  navYouthMinistry: "Ministério Jovem",
  navChristianStewardship: "Mordomia Cristã",
  navGlobalAdministration: "Administração Global",
  navPlatformUsers: "Utilizadores da plataforma",
  navAccountVerification: "Verificação de contas",
  navChurchAdministration: "Administração da Igreja",
  navMinistriesDepartments: "Ministérios e departamentos",
  navSecretariat: "Secretaria",
  navFinance: "Finanças",
  navHumanResources: "Recursos Humanos",
  navPayroll: "Processamento salarial",
  navReports: "Relatórios",
  navSignOut: "Terminar sessão",
  navSignOutLoading: "A terminar sessão…",
  navPermissionsHint: "A navegação apresenta apenas as áreas disponíveis para a tua função.",
  navSignOutError: "Não foi possível terminar a sessão. Tente novamente.",
} as const;

type TranslationKey = keyof typeof sourceStrings;

interface TranslationContextValue {
  locale: ZionLocale;
  locales: readonly ZionLocale[];
  localeLabels: typeof ZION_LOCALE_LABELS;
  setLocale: (locale: ZionLocale) => void;
  t: (key: TranslationKey) => string;
  translateText: (text: string, contentType?: "ui" | "dynamic" | "spiritual" | "system") => Promise<string>;
  dynamicTranslationUnavailable: boolean;
  ready: boolean;
}

const TranslationContext = createContext<TranslationContextValue | null>(null);

function readCached(): Record<string, Record<string, string>> {
  if (typeof window === "undefined") return {};
  try {
    const value = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

export function TranslationProvider({ children, countryCode }: { children: React.ReactNode; countryCode?: string | null }) {
  const [locale, setLocaleState] = useState<ZionLocale>(SOURCE_LOCALE);
  const [translations, setTranslations] = useState<Record<string, Record<string, string>>>(readCached);
  const [ready, setReady] = useState(false);
  const [dynamicTranslationUnavailable, setDynamicTranslationUnavailable] = useState(false);
  const [authRevision, setAuthRevision] = useState(0);
  const warmedLocales = useRef(new Set<ZionLocale>());

  useEffect(() => {
    let active = true;
    const isLocale = (value: unknown): value is ZionLocale =>
      typeof value === "string" && (ZION_LOCALES as readonly string[]).includes(value);

    const restorePreference = async () => {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        const preferred = data.user?.user_metadata?.preferred_locale;
        if (!active) return;
        if (isLocale(preferred)) {
          setLocaleState(preferred);
          window.localStorage.setItem(STORAGE_KEY, preferred);
        } else if (isLocale(stored)) {
          setLocaleState(stored);
          // If the member chose a language before signing in, promote that
          // choice to the account so it is available on their other devices.
          if (data.user) {
            const { error } = await supabase.auth.updateUser({ data: { preferred_locale: stored } });
            if (error) console.error("[ZION i18n] Could not sync the local language preference to the account.", error);
          }
        } else {
          const countryLocale = countryCode ? COUNTRY_DEFAULT_LOCALE[countryCode.toUpperCase()] : undefined;
          const browserLanguage = navigator.languages?.find((candidate) => {
            const normalized = candidate.toLowerCase();
            return ZION_LOCALES.some((supported) =>
              normalized === supported.toLowerCase() || normalized.startsWith(`${supported.toLowerCase()}-`),
            );
          });
          const suggested = countryLocale ?? (browserLanguage as ZionLocale | undefined) ?? SOURCE_LOCALE;
          setLocaleState(suggested);
          window.localStorage.setItem(STORAGE_KEY, suggested);
        }
      } catch {
        if (active && isLocale(stored)) setLocaleState(stored);
      } finally {
        if (active) setReady(true);
      }
    };

    void restorePreference();
    const supabase = createClient();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "USER_UPDATED" && event !== "TOKEN_REFRESHED") return;
      setAuthRevision((revision) => revision + 1);
      const preferred = session?.user?.user_metadata?.preferred_locale;
      if (isLocale(preferred)) {
        setLocaleState(preferred);
        window.localStorage.setItem(STORAGE_KEY, preferred);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [countryCode]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    document.documentElement.setAttribute("data-zion-locale", locale);
    window.localStorage.setItem(STORAGE_KEY, locale);
  }, [locale]);

  useEffect(() => {
    if (!ready || locale === SOURCE_LOCALE || warmedLocales.current.has(locale)) return;
    if (!ENABLE_EXTERNAL_TRANSLATION) {
      const catalog = ZION_TRANSLATION_CATALOGS[locale] ?? {};
      const missing = (Object.keys(sourceStrings) as TranslationKey[])
        .some((key) => !catalog[key]);
      // Keep offline mode honest: unsupported locales use the explicit English
      // fallback and must show the coverage indicator instead of appearing translated.
      setDynamicTranslationUnavailable(missing);
      return;
    }
    const catalog = ZION_TRANSLATION_CATALOGS[locale] ?? {};
    const missing = (Object.keys(sourceStrings) as TranslationKey[])
      .filter((key) => !catalog[key] && !translations[locale]?.[`${SOURCE_LOCALE}:${locale}:ui:${ZION_TRANSLATION_CATALOGS[SOURCE_LOCALE]?.[key] ?? sourceStrings[key]}`]);

    if (!missing.length) {
      warmedLocales.current.add(locale);
      setDynamicTranslationUnavailable(false);
      return;
    }

    let active = true;
    warmedLocales.current.add(locale);
    void (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL;
        if (!token || !apiUrl) {
          warmedLocales.current.delete(locale);
          if (active) setDynamicTranslationUnavailable(true);
          return;
        }

        const nextTranslations: Record<string, string> = {};
        for (let offset = 0; offset < missing.length; offset += 30) {
          const batch = missing.slice(offset, offset + 30);
          const response = await fetch(`${apiUrl}/v1/translation/translate/batch`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              sourceLocale: SOURCE_LOCALE,
              targetLocale: locale,
              items: batch.map((key) => ({
                id: key,
                text: ZION_TRANSLATION_CATALOGS[SOURCE_LOCALE]?.[key] ?? sourceStrings[key],
                contentType: "ui",
                context: "ZION OS and RESA product interface. Translate faithfully into the selected language; preserve product names, Bible references and proper nouns.",
              })),
            }),
          });
          if (!response.ok) throw new Error(`Translation batch returned HTTP ${response.status}`);
          const result = (await response.json()) as { items?: Array<{ id: string; text?: string; translated?: boolean }> };
          for (const item of result.items ?? []) {
            if (item.text?.trim() && item.translated !== false) {
              const key = item.id as TranslationKey;
              const sourceText = ZION_TRANSLATION_CATALOGS[SOURCE_LOCALE]?.[key] ?? sourceStrings[key];
              nextTranslations[`${SOURCE_LOCALE}:${locale}:ui:${sourceText}`] = item.text;
            }
          }
        }

        if (!active) return;
        setTranslations((current) => {
          const updated = { ...current, [locale]: { ...(current[locale] ?? {}), ...nextTranslations } };
          window.localStorage.setItem(CACHE_KEY, JSON.stringify(updated));
          return updated;
        });
        setDynamicTranslationUnavailable(false);
      } catch (error) {
        warmedLocales.current.delete(locale);
        if (active) setDynamicTranslationUnavailable(true);
        console.error("[ZION i18n] Could not complete the selected language catalog.", error);
      }
    })();

    return () => {
      active = false;
      warmedLocales.current.delete(locale);
    };
  }, [locale, ready, authRevision]);

  const setLocale = useCallback((next: ZionLocale) => {
    setDynamicTranslationUnavailable(false);
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);

    // Persist the preference in the authenticated account so it follows the
    // member across browsers and devices; local storage remains an offline fallback.
    void (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (!data.user) return;
        const { error } = await supabase.auth.updateUser({
          data: { preferred_locale: next },
        });
        if (error) {
          console.error("[ZION i18n] Could not persist the language preference to the account.", error);
        }
      } catch (error) {
        console.error("[ZION i18n] Language preference persistence failed.", error);
      }
    })();
  }, []);

  const translateText = useCallback(async (
    text: string,
    contentType: "ui" | "dynamic" | "spiritual" | "system" = "dynamic",
  ) => {
    if (!text.trim() || locale === SOURCE_LOCALE) return text;

    const sourceCatalog = ZION_TRANSLATION_CATALOGS[SOURCE_LOCALE] ?? {};
    const targetCatalog = ZION_TRANSLATION_CATALOGS[locale] ?? {};
    const englishCatalog = ZION_TRANSLATION_CATALOGS.en ?? {};
    // Match against the complete source catalog, not only the small
    // hand-written sourceStrings dictionary. This makes every bundled catalog
    // entry available to components that render LocalizedText.
    const staticKey = (Object.keys(sourceCatalog) as TranslationKey[]).find((key) =>
      sourceCatalog[key] === text || sourceStrings[key] === text || englishCatalog[key] === text,
    );
    if (staticKey) {
      const bundled = targetCatalog[staticKey] ?? englishCatalog[staticKey];
      if (bundled) return bundled;
    }

    const cacheKey = `${SOURCE_LOCALE}:${locale}:${contentType}:${text}`;
    const cached = translations[locale]?.[cacheKey];
    if (cached) return cached;
    // Free/offline mode: resolve known UI copy from bundled catalogs above.
    // Unknown UI strings remain readable and raise a precise coverage warning;
    // arbitrary user content is never silently sent to a paid provider.
    if (!ENABLE_EXTERNAL_TRANSLATION) {
      if (contentType === "ui") setDynamicTranslationUnavailable(true);
      return text;
    }

    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL;
      if (!token || !apiUrl) {
        console.warn("[ZION i18n] Dynamic translation requires an authenticated session and NEXT_PUBLIC_ZION_API_URL.");
        setDynamicTranslationUnavailable(true);
        return text;
      }

      const response = await fetch(`${apiUrl}/v1/translation/translate`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sourceLocale: SOURCE_LOCALE,
          targetLocale: locale,
          text,
          contentType,
        }),
      });
      if (!response.ok) {
        console.error(`[ZION i18n] Translation API returned HTTP ${response.status}.`);
        setDynamicTranslationUnavailable(true);
        return text;
      }

      const result = (await response.json()) as { text?: string };
      if (!result.text) {
        setDynamicTranslationUnavailable(true);
        return text;
      }

      setTranslations((current) => {
        const next = {
          ...current,
          [locale]: {
            ...(current[locale] ?? {}),
            [cacheKey]: result.text!,
          },
        };
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(next));
        return next;
      });
      setDynamicTranslationUnavailable(false);
      return result.text;
    } catch (error) {
      console.error("[ZION i18n] Dynamic translation failed; showing source text.", error);
      setDynamicTranslationUnavailable(true);
      return text;
    }
  }, [locale, translations]);

  const t = useCallback((key: TranslationKey): string => {
    const sourceText: string = sourceStrings[key];
    const sourceCatalogText = ZION_TRANSLATION_CATALOGS[SOURCE_LOCALE]?.[key] ?? sourceText;
    const catalog: Record<string, string> = ZION_TRANSLATION_CATALOGS[locale] ?? {};
    const cached = translations[locale]?.[`${SOURCE_LOCALE}:${locale}:ui:${sourceCatalogText}`];
    if (locale === SOURCE_LOCALE) return catalog[key] ?? sourceCatalogText;
    // Incomplete catalogs are completed through the authenticated batch translation
    // service; English is the explicit temporary fallback, never mixed source copy.
    const englishFallback = ZION_TRANSLATION_CATALOGS.en?.[key];
    return catalog[key] ?? cached ?? englishFallback ?? sourceCatalogText;
  }, [locale, translations]);

  const value = useMemo(() => ({
    locale,
    locales: ZION_LOCALES,
    localeLabels: ZION_LOCALE_LABELS,
    setLocale,
    t,
    translateText,
    dynamicTranslationUnavailable,
    ready,
  }), [locale, setLocale, t, translateText, dynamicTranslationUnavailable, ready]);

  return (
    <TranslationContext.Provider value={value}>
      {ready ? children : (
        <div lang="en" className="flex min-h-[100dvh] items-center justify-center bg-[#09090B] text-white" role="status" aria-live="polite" aria-busy="true">
          <div className="flex flex-col items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C8A24A]/40 bg-white/[0.04] text-xl font-semibold text-[#E5B84B] shadow-[0_0_40px_rgba(200,162,74,0.12)]">Z</div>
            <span className="text-xs font-semibold uppercase tracking-[0.3em] text-white/65">ZION OS</span>
            <span className="h-px w-20 overflow-hidden bg-white/10"><span className="block h-px w-1/2 animate-pulse bg-[#C8A24A]" /></span>
          </div>
        </div>
      )}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(TranslationContext);
  if (!context) throw new Error("useTranslation must be used inside TranslationProvider");
  return context;
}

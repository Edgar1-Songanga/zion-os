"use client";

import Link from "next/link";
import { useTranslation } from "@/components/i18n";

type WorkArea = { title: string; description: string; href: string };

const copy = {
  "pt-AO": {
    eyebrow: "ZION OS · ACESSO POR FUNÇÃO", heading: "A tua área de trabalho",
    intro: "As áreas apresentadas dependem das funções e permissões atribuídas à tua conta.",
    count: "área(s) disponível(eis)", open: "ABRIR ÁREA",
    areas: {
      "/admin": ["Administração global", "Governação da plataforma e hierarquia institucional."],
      "/secretariat": ["Secretaria", "Registos e processos de membresia."],
      "/finance": ["Tesouraria", "Contabilidade, contribuições e relatórios financeiros."],
      "/ministry": ["Ministérios", "Departamentos, equipas e actividade ministerial."],
      "/reports": ["Relatórios", "Indicadores e acompanhamento institucional."],
      "/hr": ["Recursos humanos", "Gestão de pessoas nos níveis autorizados."],
      "/payroll": ["Processamento salarial", "Operações de processamento salarial."],
      "/church-administration": ["Administração da igreja", "Estrutura e gestão da organização local."],
      "/resa": ["Comunidade RESA", "Aceder à comunidade e às publicações."],
    },
  },
  "pt-PT": {
    eyebrow: "ZION OS · ACESSO POR FUNÇÃO", heading: "A tua área de trabalho",
    intro: "As áreas apresentadas dependem das funções e permissões atribuídas à tua conta.",
    count: "área(s) disponível(eis)", open: "ABRIR ÁREA",
    areas: {
      "/admin": ["Administração global", "Governação da plataforma e hierarquia institucional."],
      "/secretariat": ["Secretariado", "Registos e processos de membros."],
      "/finance": ["Tesouraria", "Contabilidade, contribuições e relatórios financeiros."],
      "/ministry": ["Ministérios", "Departamentos, equipas e atividade ministerial."],
      "/reports": ["Relatórios", "Indicadores e acompanhamento institucional."],
      "/hr": ["Recursos humanos", "Gestão de pessoas nos níveis autorizados."],
      "/payroll": ["Processamento salarial", "Operações de processamento salarial."],
      "/church-administration": ["Administração da igreja", "Estrutura e gestão da organização local."],
      "/resa": ["Comunidade RESA", "Aceder à comunidade e às publicações."],
    },
  },
  en: {
    eyebrow: "ZION OS · ROLE-BASED ACCESS", heading: "Your workspace",
    intro: "The areas shown depend on the roles and permissions assigned to your account.",
    count: "available area(s)", open: "OPEN AREA",
    areas: {
      "/admin": ["Global administration", "Platform governance and institutional hierarchy."],
      "/secretariat": ["Secretariat", "Membership records and processes."],
      "/finance": ["Treasury", "Accounting, contributions and financial reports."],
      "/ministry": ["Ministries", "Departments, teams and ministry activity."],
      "/reports": ["Reports", "Institutional indicators and oversight."],
      "/hr": ["Human resources", "People management within your authorised scope."],
      "/payroll": ["Payroll", "Payroll processing operations."],
      "/church-administration": ["Church administration", "Local organisation structure and management."],
      "/resa": ["RESA Community", "Access the community and its posts."],
    },
  },
  fr: {
    eyebrow: "ZION OS · ACCÈS PAR FONCTION", heading: "Votre espace de travail",
    intro: "Les espaces affichés dépendent des fonctions et des autorisations attribuées à votre compte.",
    count: "espace(s) disponible(s)", open: "OUVRIR L’ESPACE",
    areas: {
      "/admin": ["Administration globale", "Gouvernance de la plateforme et hiérarchie institutionnelle."],
      "/secretariat": ["Secrétariat", "Registres et processus d’adhésion."],
      "/finance": ["Trésorerie", "Comptabilité, contributions et rapports financiers."],
      "/ministry": ["Ministères", "Départements, équipes et activités ministérielles."],
      "/reports": ["Rapports", "Indicateurs et suivi institutionnel."],
      "/hr": ["Ressources humaines", "Gestion du personnel dans le périmètre autorisé."],
      "/payroll": ["Paie", "Opérations de traitement de la paie."],
      "/church-administration": ["Administration de l’église", "Structure et gestion de l’organisation locale."],
      "/resa": ["Communauté RESA", "Accéder à la communauté et aux publications."],
    },
  },
  es: {
    eyebrow: "ZION OS · ACCESO POR FUNCIÓN", heading: "Tu espacio de trabajo",
    intro: "Las áreas mostradas dependen de las funciones y permisos asignados a tu cuenta.",
    count: "área(s) disponible(s)", open: "ABRIR ÁREA",
    areas: {
      "/admin": ["Administración global", "Gobernanza de la plataforma y jerarquía institucional."],
      "/secretariat": ["Secretaría", "Registros y procesos de membresía."],
      "/finance": ["Tesorería", "Contabilidad, contribuciones e informes financieros."],
      "/ministry": ["Ministerios", "Departamentos, equipos y actividad ministerial."],
      "/reports": ["Informes", "Indicadores y seguimiento institucional."],
      "/hr": ["Recursos humanos", "Gestión de personas dentro del ámbito autorizado."],
      "/payroll": ["Nóminas", "Operaciones de procesamiento de nóminas."],
      "/church-administration": ["Administración de la iglesia", "Estructura y gestión de la organización local."],
      "/resa": ["Comunidad RESA", "Acceder a la comunidad y a las publicaciones."],
    },
  },
  de: {
    eyebrow: "ZION OS · ROLLENBASIERTER ZUGANG", heading: "Dein Arbeitsbereich",
    intro: "Die angezeigten Bereiche richten sich nach den Rollen und Berechtigungen deines Kontos.",
    count: "verfügbare(r) Bereich(e)", open: "BEREICH ÖFFNEN",
    areas: {
      "/admin": ["Globale Verwaltung", "Plattformverwaltung und institutionelle Hierarchie."],
      "/secretariat": ["Sekretariat", "Mitgliederverwaltung und -prozesse."],
      "/finance": ["Finanzverwaltung", "Buchhaltung, Beiträge und Finanzberichte."],
      "/ministry": ["Gemeindedienste", "Abteilungen, Teams und Aktivitäten."],
      "/reports": ["Berichte", "Institutionelle Kennzahlen und Überwachung."],
      "/hr": ["Personalwesen", "Personalverwaltung im genehmigten Zuständigkeitsbereich."],
      "/payroll": ["Lohnabrechnung", "Lohnabrechnungsprozesse."],
      "/church-administration": ["Gemeindeverwaltung", "Struktur und Verwaltung der lokalen Organisation."],
      "/resa": ["RESA-Gemeinschaft", "Gemeinschaft und Beiträge aufrufen."],
    },
  },
  it: {
    eyebrow: "ZION OS · ACCESSO PER RUOLO", heading: "La tua area di lavoro",
    intro: "Le aree mostrate dipendono dai ruoli e dalle autorizzazioni assegnati al tuo account.",
    count: "area(e) disponibile(i)", open: "APRI AREA",
    areas: {
      "/admin": ["Amministrazione globale", "Governance della piattaforma e gerarchia istituzionale."],
      "/secretariat": ["Segreteria", "Registri e processi dei membri."],
      "/finance": ["Tesoreria", "Contabilità, contributi e rapporti finanziari."],
      "/ministry": ["Ministeri", "Dipartimenti, gruppi e attività ministeriali."],
      "/reports": ["Rapporti", "Indicatori e monitoraggio istituzionale."],
      "/hr": ["Risorse umane", "Gestione del personale nei limiti autorizzati."],
      "/payroll": ["Elaborazione paghe", "Operazioni di elaborazione delle paghe."],
      "/church-administration": ["Amministrazione della chiesa", "Struttura e gestione dell'organizzazione locale."],
      "/resa": ["Comunità RESA", "Accedi alla comunità e alle pubblicazioni."],
    },
  },
} as const;

const english = copy.en;

export default function WorkAreaPanel({ areas }: { areas: WorkArea[] }) {
  const { locale, ready } = useTranslation();
  const language = locale in copy ? (locale as keyof typeof copy) : "en";
  const words = copy[language];
  return (
    <section lang={locale} aria-busy={!ready} className="zion-theme-content mx-auto mb-8 w-full max-w-7xl px-4 pt-6 sm:px-8" aria-labelledby="work-area-title">
      <div className="zion-theme-card rounded-[24px] border border-slate-200/90 bg-white p-5 shadow-[0_8px_28px_rgba(9,27,47,0.055)] sm:p-7">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{words.eyebrow}</p>
            <h1 id="work-area-title" className="mt-2 text-2xl font-semibold text-slate-900 sm:text-3xl">{words.heading}</h1>
            <p className="mt-2 text-sm text-slate-600">{words.intro}</p>
          </div>
          <span className="text-xs text-slate-500">{areas.length} {words.count}</span>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {areas.map((area) => {
            const pending = area.title.includes("verificação pendente");
            const translated = words.areas[area.href as keyof typeof english.areas] ?? [area.title, area.description];
            const [title, description] = translated;
            return pending ? (
              <div key={area.href} className="zion-theme-card rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <h2 className="font-semibold text-amber-950">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-amber-900">{description}</p>
              </div>
            ) : (
              <Link key={area.href} href={area.href} className="zion-theme-card group flex min-h-[156px] flex-col rounded-[18px] border border-slate-200 bg-white p-5 shadow-[0_3px_14px_rgba(9,27,47,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_14px_32px_rgba(9,27,47,0.085)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315F86] focus-visible:ring-offset-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">{title}</h2>
                  <span aria-hidden="true" className="text-lg text-slate-400 transition group-hover:translate-x-1 group-hover:text-[#0B2D4D]">→</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#0B2D4D]">{words.open}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

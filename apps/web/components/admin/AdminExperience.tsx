"use client";

import Link from "next/link";
import AdministrationHero from "./AdministrationHero";
import OrganizationOverview from "./OrganizationOverview";
import DepartmentsGrid from "./DepartmentsGrid";
import MembershipsOverview from "./MembershipsOverview";
import RoleAccessManager from "@/components/organization/RoleAccessManager";

const administrationAreas = [
  { title: "Secretaria", description: "Registo de membros, famílias, transferências e batismos.", href: "/secretariat", tag: "Membresia" },
  { title: "Tesouraria e finanças", description: "Plano de contas, lançamentos e consulta financeira.", href: "/finance", tag: "Financeiro" },
  { title: "Recursos humanos", description: "Gestão de pessoas e registos de recursos humanos.", href: "/hr", tag: "Pessoas" },
  { title: "Folha salarial", description: "Processos e operações de processamento salarial.", href: "/payroll", tag: "Pessoal" },
  { title: "Relatórios", description: "Indicadores e relatórios operacionais disponíveis.", href: "/reports", tag: "Controlo" },
  { title: "Ministérios e departamentos", description: "Estrutura ministerial, equipas e atividade departamental.", href: "/ministry", tag: "Departamentos" },
  { title: "Painel da igreja", description: "Visão institucional, unidades e estrutura da organização.", href: "/church-administration", tag: "Organização" },
];

export default function AdminExperience() {
  return (
    <main className="zion-page zion-theme-content min-h-screen bg-[var(--zion-canvas)] px-4 py-5 text-[var(--zion-text)] sm:px-7 sm:py-8">
      <div className="mx-auto max-w-[1440px] space-y-7">
        <AdministrationHero />

        <section aria-labelledby="administration-areas-title" className="zion-panel p-5 sm:p-7">
          <div className="mb-6 flex flex-col gap-2 border-b border-slate-100 pb-5">
            <p className="zion-eyebrow">Centro de gestão</p>
            <h2 id="administration-areas-title" className="text-2xl font-semibold tracking-tight text-slate-950">Administração</h2>
            <p className="max-w-3xl text-sm leading-6 text-slate-600">
              Aceda aos departamentos da organização a partir de um único lugar. Cada área mantém o seu próprio ecrã e permissões; este painel centraliza a navegação sem duplicar os módulos.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {administrationAreas.map((area) => (
              <Link
                key={area.href}
                href={area.href}
                className="zion-theme-card group flex min-h-[168px] flex-col rounded-[18px] border border-slate-200 bg-white p-5 shadow-[0_3px_14px_rgba(9,27,47,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_14px_32px_rgba(9,27,47,0.085)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315F86] focus-visible:ring-offset-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold leading-6 text-slate-900">{area.title}</h3>
                  <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.1em] text-slate-500">{area.tag}</span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-600">{area.description}</p>
                <span className="mt-auto inline-flex items-center gap-2 pt-5 text-xs font-bold text-[#0B2D4D]">
                  Abrir área <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <div id="organization-overview" className="scroll-mt-6"><OrganizationOverview /></div>
        <MembershipsOverview />
        <RoleAccessManager />
        <div id="department-overview" className="scroll-mt-6"><DepartmentsGrid /></div>
      </div>
    </main>
  );
}

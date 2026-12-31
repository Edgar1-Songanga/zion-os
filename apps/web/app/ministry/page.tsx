import MinistryLivePage from "@/components/ministry/MinistryLivePage";
import { requireAnyOrganizationRole } from "@/lib/auth/require-role";

export default async function MinistryPage() {
  await requireAnyOrganizationRole(
    ["organization_owner", "organization_admin", "organization_leader", "pastor", "ministry_leader", "department_leader", "sabbath_school_director"],
    "/ministry",
  );
  return (
    <main className="zion-theme-content min-h-screen p-8">
      <div className="mx-auto max-w-7xl">
        <MinistryLivePage />
      </div>
    </main>
  );
}

import { requireRole } from "@/lib/auth";
import { PageHeader } from "@/components/shared/bits";
import { CreateOpportunityForm } from "./create-form";

export const metadata = { title: "Create opportunity" };

export default async function CreateOpportunityPage() {
  await requireRole("business");
  return (
    <>
      <PageHeader title="Create opportunity" subtitle="Post a campaign or project. AI will recommend the best students." />
      <div className="max-w-3xl">
        <CreateOpportunityForm />
      </div>
    </>
  );
}

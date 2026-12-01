/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Star } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadStudentSummaries } from "@/lib/matching";
import { Avatar, StatCard } from "@/components/shared/bits";
import { Badge } from "@/components/ui/badge";
import { formatNaira } from "@/lib/utils";

export const metadata = { title: "Student profile" };

export default async function StudentProfileForBusiness({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireRole("business");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [student] = await loadStudentSummaries({ db: supabase, admin: createAdminClient() }, [id]);
  if (!student) notFound();

  return (
    <>
      <Link href="/business/opportunities" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>

      <div className="surface p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={student.full_name} src={student.avatar_url} size="xl" />
          <div>
            <h1 className="font-display text-3xl font-bold">{student.full_name}</h1>
            <p className="mt-1 text-muted">
              {student.university ?? "University not set"}
              {student.department ? ` · ${student.department}` : ""}
            </p>
            <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-brand">
              <Star className="h-4 w-4 fill-brand" /> {student.rating.toFixed(1)} rating
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Completed" value={student.completed_opportunities} hint="Opportunities" />
          <StatCard label="Sales" value={student.sales_count} hint="Tracked on LINKR" />
          <StatCard label="Commission earned" value={formatNaira(student.earnings_total)} />
          <StatCard label="Campus network" value={student.campus_network_size.toLocaleString()} hint="Students reachable" />
        </div>

        <h2 className="mt-8 font-display text-lg font-bold">Skills</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {student.skills.length ? student.skills.map((s) => <Badge key={s} tone="brand">{s}</Badge>) : <p className="text-sm text-muted">No skills listed.</p>}
        </div>

        {student.interests.length > 0 ? (
          <>
            <h2 className="mt-6 font-display text-lg font-bold">Interests</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {student.interests.map((s) => (
                <Badge key={s}>{s}</Badge>
              ))}
            </div>
          </>
        ) : null}

        <h2 className="mt-6 font-display text-lg font-bold">Experience</h2>
        <p className="mt-2 whitespace-pre-line leading-relaxed text-white/75">{student.experience || "No experience added yet."}</p>
      </div>
    </>
  );
}

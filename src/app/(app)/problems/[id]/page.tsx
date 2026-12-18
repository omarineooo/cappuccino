import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PROBLEMS, getProblem } from "@/lib/data/problems";
import { SolveWorkspace } from "@/components/solve/SolveWorkspace";
import { PageLoader } from "@/components/ui/PageLoader";

// Every archive problem is prerendered. With Supabase this becomes a cached query.
export function generateStaticParams() {
  return PROBLEMS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/problems/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = getProblem(id);
  if (!p) return { title: "Problem not found" };
  return {
    title: `${p.title} (${p.rating})`,
    description: `${p.statement.slice(0, 140)}`,
  };
}

// The URL is read inside Suspense so navigations show the loader instantly.
export default function ProblemPage({ params }: PageProps<"/problems/[id]">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Problem params={params} />
    </Suspense>
  );
}

async function Problem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const problem = getProblem(id);
  if (!problem) notFound();
  return <SolveWorkspace problem={problem} backHref="/problems" />;
}

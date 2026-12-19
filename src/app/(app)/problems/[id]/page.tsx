import type { Metadata } from "next";
import { Suspense } from "react";
import { PROBLEMS, getProblem } from "@/lib/data/problems";
import { SolveWorkspace } from "@/components/solve/SolveWorkspace";
import { RemoteProblem } from "@/components/problems/RemoteProblem";
import { PageLoader } from "@/components/ui/PageLoader";
import { safeDecode } from "@/lib/utils";

// Every archive problem is prerendered. With Supabase this becomes a cached query.
export function generateStaticParams() {
  return PROBLEMS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/problems/[id]">): Promise<Metadata> {
  const id = safeDecode((await params).id);
  const p = getProblem(id);
  // An imported problem is not known at build time: the id is all there is here.
  if (!p) return { title: id };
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
  const id = safeDecode((await params).id);
  const problem = getProblem(id);
  // Bundled problems render immediately; anything else is loaded from the
  // archive through services.problems.get(id).
  if (!problem) return <RemoteProblem id={id} />;
  return <SolveWorkspace problem={problem} backHref="/problems" />;
}

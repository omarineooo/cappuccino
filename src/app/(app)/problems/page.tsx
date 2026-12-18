import type { Metadata } from "next";
import { ProblemsView } from "@/components/problems/ProblemsView";

export const metadata: Metadata = {
  title: "Codeforces problems by level",
  description: "Codeforces problems sorted from easy to hard. Filter by topic and difficulty, then solve and get judged in one place.",
};

export default function ProblemsPage() {
  return <ProblemsView />;
}

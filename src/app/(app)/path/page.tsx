import type { Metadata } from "next";
import { PathView } from "@/components/path/PathView";

export const metadata: Metadata = {
  title: "My path — skills for your field",
  description: "Pick a field and a focus. Barista maps its fine skills and brews real tasks to train them.",
};

export default function PathPage() {
  return <PathView />;
}

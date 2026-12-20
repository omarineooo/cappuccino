import type { Metadata } from "next";
import { PlacementView } from "@/components/placement/PlacementView";
import { RequireUser } from "@/components/auth/RequireUser";

export const metadata: Metadata = {
  title: "Placement test",
  description: "Two problems per round find your real competitive programming level. Takes a few rounds.",
};

export default function PlacementPage() {
  return (
    <RequireUser>
      <PlacementView />
    </RequireUser>
  );
}

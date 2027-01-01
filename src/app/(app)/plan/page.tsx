import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Plan" };

export default function PlanPage() {
  return (
    <ComingSoon
      title="Plan"
      text="Todavía no está lista. Aquí verás varios meses a la vez."
    />
  );
}

import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Metas" };

export default function GoalsPage() {
  return (
    <ComingSoon
      title="Metas"
      text="Todavía no está lista. Aquí llevarás tus deudas, ahorros y compras."
    />
  );
}

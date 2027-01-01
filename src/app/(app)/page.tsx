import Link from "next/link";
import { ComingSoon } from "@/components/coming-soon";

export default function Home() {
  return (
    <>
      <ComingSoon
        title="Mes"
        text="Todavía no está lista. Aquí verás cuánto te sobra este mes."
      />
      <Link
        href="/ajustes"
        className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-accent px-4 font-medium text-on-accent"
      >
        Registrar salario y gastos fijos
      </Link>
    </>
  );
}

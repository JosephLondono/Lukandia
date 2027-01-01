"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  use,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import { type CommandName, commands } from "@/commands";
import { type ActionResult, execute } from "@/commands/command";
import { AppProvider, withBase } from "@/components/app-context";
import type { Transaction } from "@/data/run-as-user";
import { createDemo, type DemoTransaction } from "./database";

const BASE = "/demo";

type Demo = {
  /** `null` mientras se prepara. */
  transaction: DemoTransaction | null;
  failed: boolean;
  /** Las pantallas visibles, para actualizarlas después de cada cambio. */
  screens: Set<() => Promise<void>>;
};

const DemoContext = createContext<Demo | null>(null);

export function DemoProvider({
  migrations,
  data,
  children,
}: {
  migrations: string[];
  data: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [transaction, setTransaction] = useState<DemoTransaction | null>(null);
  const [failed, setFailed] = useState(false);
  const [screens] = useState(() => new Set<() => Promise<void>>());
  const create = useEffectEvent(() => createDemo(migrations, data));

  useEffect(() => {
    let isCurrent = true;
    create().then(
      (ready) => isCurrent && setTransaction(() => ready),
      () => isCurrent && setFailed(true),
    );
    return () => {
      isCurrent = false;
    };
  }, []);

  async function run(name: CommandName, form: FormData): Promise<ActionResult> {
    if (!transaction) return "La demo todavía se está preparando.";
    const command = commands[name];
    const problem = await execute(command, form, transaction);
    if (problem) return problem;
    await Promise.all([...screens].map((refresh) => refresh()));
    if (command.goTo) router.push(withBase(BASE, command.goTo));
    return null;
  }

  return (
    <DemoContext value={{ transaction, failed, screens }}>
      <AppProvider run={run} base={BASE}>
        {children}
      </AppProvider>
    </DemoContext>
  );
}

/** Carga los datos de una pantalla y los mantiene al día. */
export function DemoData<T>({
  load,
  loading,
  children,
}: {
  load: (tx: Transaction) => Promise<T>;
  loading: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const demo = use(DemoContext);
  if (!demo) throw new Error("Falta DemoProvider");
  const { transaction, failed, screens } = demo;
  const [data, setData] = useState<{ value: T } | null>(null);
  const reload = useEffectEvent(async () => {
    if (transaction) setData({ value: await transaction(load) });
  });

  useEffect(() => {
    if (!transaction) return;
    const refresh = () => reload();
    screens.add(refresh);
    refresh();
    return () => {
      screens.delete(refresh);
    };
  }, [transaction, screens]);

  if (failed) {
    return (
      <p role="alert" className="mt-6">
        No pudimos preparar la demo en este navegador. Prueba con una versión
        reciente de Chrome, Edge, Firefox o Safari.
      </p>
    );
  }
  if (!data) {
    return (
      <>
        <p className="mt-4 text-sm text-muted">
          Preparando la demo. La primera vez tarda unos segundos.
        </p>
        {loading}
      </>
    );
  }
  return children(data.value);
}

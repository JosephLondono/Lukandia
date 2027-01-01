import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { loadSettingsPage } from "@/data/pages";
import { withUser } from "@/data/with-user";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "../loading-blocks";
import { SettingsHeader, SettingsScreen } from "./settings-screen";

export const metadata: Metadata = { title: "Ajustes" };

export default function SettingsPage() {
  return (
    <Page>
      <SettingsHeader />
      <Suspense
        fallback={
          <LoadingBlocks
            label="Cargando tus ajustes…"
            heights={["h-32", "h-64"]}
          />
        }
      >
        <Settings />
      </Suspense>
    </Page>
  );
}

async function Settings() {
  const user = await requireUser();
  const now = today();
  const data = await withUser((tx) => loadSettingsPage(tx, now));
  return (
    <SettingsScreen {...data}>
      <section aria-labelledby="account">
        <h2 id="account" className="text-lg font-semibold">
          Cuenta
        </h2>
        <p className="mt-1 break-words text-muted">{user.email}</p>
        <form method="post" action="/auth/sign-out">
          <button
            type="submit"
            className="-ml-2 h-12 cursor-pointer px-2 text-sm underline underline-offset-4"
          >
            Salir
          </button>
        </form>
      </section>
    </SettingsScreen>
  );
}

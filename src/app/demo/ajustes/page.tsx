"use client";

import { Page } from "@/components/page";
import { loadSettingsPage } from "@/data/pages";
import { today } from "@/lib/dates-es";
import {
  SettingsHeader,
  SettingsScreen,
} from "../../(app)/ajustes/settings-screen";
import { LoadingBlocks } from "../../(app)/loading-blocks";
import { DemoData } from "../demo-provider";

export default function DemoSettingsPage() {
  return (
    <Page>
      <SettingsHeader />
      <DemoData
        load={(tx) => loadSettingsPage(tx, today())}
        loading={
          <LoadingBlocks
            label="Cargando los ajustes…"
            heights={["h-32", "h-64"]}
          />
        }
      >
        {(data) => <SettingsScreen {...data}>{null}</SettingsScreen>}
      </DemoData>
    </Page>
  );
}

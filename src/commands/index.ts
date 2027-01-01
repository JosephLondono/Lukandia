import type { Command } from "./command";
import { goalCommands } from "./goals";
import { monthCommands } from "./month";
import { planCommands } from "./plan";
import { settingsCommands } from "./settings";

export const commands = {
  ...monthCommands,
  ...goalCommands,
  ...planCommands,
  ...settingsCommands,
} satisfies Record<string, Command>;

export type CommandName = keyof typeof commands;

import { expect, test } from "bun:test";
import {
  BACKUP_TABLES,
  formatCopies,
  keepColumns,
  parseCopies,
  summarize,
} from "./backup-file";

const block = (table: string, columns: string, ...rows: string[]) => {
  const [schema, name] = table.split(".");
  const names = columns.replace(/\w+/g, '"$&"');
  return [
    `COPY "${schema}"."${name}" (${names}) FROM stdin;`,
    ...rows,
    "\\.",
    "",
  ];
};
const dump = [
  "SET statement_timeout = 0;",
  ...block("auth.sessions", "id", "secreto"),
  ...BACKUP_TABLES.toReversed().flatMap((table) =>
    table === "public.entries"
      ? block(
          table,
          "name, planned_amount, actual_amount",
          "Mercado\\tcon tab\t500\t450",
          "Regalo\t300\t\\N",
        )
      : block(table, "id", "1"),
  ),
].join("\n");

test("guarda solo lo necesario, en orden, y sin sesiones", () => {
  const copies = parseCopies(dump);
  expect(copies.map((copy) => copy.table)).toEqual(BACKUP_TABLES);
  const file = formatCopies(copies);
  expect(file).not.toContain("secreto");
  expect(parseCopies(file)).toEqual(copies);
  expect(summarize(copies[8])).toBe("2 (1250)");
});

test("una copia cortada o sin una tabla no pasa por buena", () => {
  expect(() => parseCopies(dump.slice(0, -4))).toThrow("incompleta");
  expect(() => parseCopies("")).toThrow("Falta la tabla");
});

test("quita columnas que la otra base no conoce", () => {
  const copy = { table: "t", columns: ["a", "b"], rows: [["1", "2"]] };
  expect(keepColumns(copy, new Set(["b"]))).toEqual({
    table: "t",
    columns: ["b"],
    rows: [["2"]],
  });
});

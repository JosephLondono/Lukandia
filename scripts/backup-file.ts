/** Lo que se guarda, en el orden en que se puede restaurar. */
export const BACKUP_TABLES = [
  "app_private.allowed_emails",
  "auth.users",
  "auth.identities",
  "public.salary_rates",
  "public.recurring_expenses",
  "public.recurring_amounts",
  "public.goals",
  "public.incomes",
  "public.entries",
];

export type TableCopy = { table: string; columns: string[]; rows: string[][] };

/**
 * Lee los bloques COPY de un volcado de PostgreSQL. Deja fuera las sesiones y
 * los tokens de acceso: una copia no debe servir para entrar a la cuenta.
 */
export function parseCopies(dump: string): TableCopy[] {
  const found = new Map<string, TableCopy>();
  const lines = dump.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const header = /^COPY (\S+) \((.*)\) FROM stdin;$/.exec(lines[i]);
    if (!header) continue;
    const table = header[1].replaceAll('"', "");
    const columns = header[2].replaceAll('"', "").split(", ");
    const rows: string[][] = [];
    for (i++; lines[i] !== "\\."; i++) {
      if (lines[i] === undefined) throw new Error(`${table} está incompleta`);
      rows.push(lines[i].split("\t"));
    }
    found.set(table, { table, columns, rows });
  }
  return BACKUP_TABLES.map((table) => {
    const copy = found.get(table);
    if (!copy) throw new Error(`Falta la tabla ${table}`);
    return copy;
  });
}

/** SQL normal, que `psql` puede restaurar sin nada más. */
export function formatCopies(copies: readonly TableCopy[]): string {
  return copies
    .map(({ table, columns, rows }) => {
      const names = columns.map((column) => `"${column}"`).join(", ");
      const [schema, name] = table.split(".");
      const data = rows.map((row) => `${row.join("\t")}\n`).join("");
      return `COPY "${schema}"."${name}" (${names}) FROM stdin;\n${data}\\.\n`;
    })
    .join("\n");
}

/** Quita las columnas que la otra base no tiene, por ser de otra versión. */
export function keepColumns(
  copy: TableCopy,
  allowed: ReadonlySet<string>,
): TableCopy {
  const kept = copy.columns.flatMap((name, i) => (allowed.has(name) ? i : []));
  return {
    table: copy.table,
    columns: kept.map((i) => copy.columns[i]),
    rows: copy.rows.map((row) => kept.map((i) => row[i])),
  };
}

/** Registros y suma de montos de cada tabla, para comparar dos copias. */
export function summarize({ columns, rows }: TableCopy): string {
  const amounts = columns.flatMap((name, i) =>
    name.endsWith("amount") ? i : [],
  );
  let total = BigInt(0);
  for (const row of rows) {
    for (const i of amounts) if (row[i] !== "\\N") total += BigInt(row[i]);
  }
  return amounts.length > 0 ? `${rows.length} (${total})` : `${rows.length}`;
}

import { afterAll, describe, expect, test } from "bun:test";
import postgres from "postgres";
import { checkConnections } from "../../src/data/check-connections";
import { parseEnv } from "../../src/env-schema";

const env = parseEnv(process.env);
const options = { max: 1, connect_timeout: 5, prepare: false };
const sql = postgres(env.DATABASE_URL, options);
const services = {
  sql,
  supabaseUrl: env.SUPABASE_URL,
  supabaseKey: env.SUPABASE_PUBLISHABLE_KEY,
};

function urlWith(
  changes: Partial<Pick<URL, "username" | "password" | "port">>,
) {
  return Object.assign(new URL(env.DATABASE_URL), changes).href;
}

async function problemsWith(databaseUrl: string): Promise<string[]> {
  const other = postgres(databaseUrl, options);
  try {
    return await checkConnections({ ...services, sql: other });
  } finally {
    await other.end({ timeout: 1 });
  }
}

afterAll(() => sql.end());

describe("comprobación de conexiones", () => {
  test("sin problemas cuando todo está encendido", async () => {
    expect(await checkConnections(services)).toEqual([]);
  });

  test("detecta la base apagada y la contraseña incorrecta", async () => {
    const [down] = await problemsWith(urlWith({ port: "1" }));
    expect(down).toContain("no responde");
    const [denied] = await problemsWith(urlWith({ password: "incorrecta" }));
    expect(denied).toContain("contraseña incorrectos");
    expect(denied).not.toContain("incorrecta.");
  });

  test("rechaza un usuario que puede saltarse RLS", async () => {
    const admin = urlWith({ username: "postgres", password: "postgres" });
    expect((await problemsWith(admin))[0]).toContain("RLS");
  });

  test("detecta el login apagado", async () => {
    const problems = await checkConnections({
      ...services,
      supabaseUrl: "http://127.0.0.1:1",
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("Login: no responde");
  });
});

describe("rol app_server", () => {
  test("sin usuario indicado no puede leer tablas", async () => {
    const admin = postgres(
      urlWith({ username: "postgres", password: "postgres" }),
      options,
    );
    try {
      await admin`create table public.role_probe (id int)`;
      await admin`grant select on public.role_probe to authenticated`;
      await expect(
        sql`select * from public.role_probe`.execute(),
      ).rejects.toThrow("permission denied");
      const rows = await sql.begin(async (tx) => {
        await tx`set local role authenticated`;
        return tx`select * from public.role_probe`;
      });
      expect(rows).toHaveLength(0);
    } finally {
      await admin`drop table if exists public.role_probe`;
      await admin.end();
    }
  });

  test("no puede actuar como administrador", async () => {
    for (const role of ["postgres", "service_role", "supabase_admin"]) {
      await expect(
        sql.begin((tx) => tx`set local role ${tx(role)}`),
      ).rejects.toThrow("permission denied");
    }
  });
});

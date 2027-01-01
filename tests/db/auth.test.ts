import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { runAsUser } from "../../src/data/run-as-user";
import { parseEnv } from "../../src/env-schema";

const env = parseEnv(process.env);
const options = { max: 1, connect_timeout: 5, prepare: false };
const app = postgres(env.DATABASE_URL, options);
const db = drizzle(app);
const adminUrl = Object.assign(new URL(env.DATABASE_URL), {
  username: "supabase_admin",
  password: "postgres",
}).href;
const admin = postgres(adminUrl, { ...options, onnotice: () => {} });

afterAll(async () => {
  await Promise.all([app.end(), admin.end()]);
});

describe("registro", () => {
  const allowed = "permitido@lukandia.test";

  async function hook(email: string, provider: string) {
    const event = { user: { email, app_metadata: { provider } } };
    // Con el mismo rol que usa el servicio de login.
    const [row] = await admin.begin(async (tx) => {
      await tx`set local role supabase_auth_admin`;
      return tx`
        select app_private.before_user_created(${tx.json(event)}) as result`;
    });
    return row?.result;
  }

  beforeAll(async () => {
    await admin`
      insert into app_private.allowed_emails values (${allowed})
      on conflict do nothing`;
  });
  afterAll(async () => {
    await admin`delete from app_private.allowed_emails where email = ${allowed}`;
  });

  test("acepta un correo de la lista que entra con Google", async () => {
    expect(await hook(allowed, "google")).toEqual({});
    expect(await hook("Permitido@Lukandia.test", "google")).toEqual({});
  });

  test("rechaza otro correo, y cualquier método que no sea Google", async () => {
    const rejected = {
      error: { http_code: 403, message: "email_not_allowed" },
    };
    expect(await hook("otro@lukandia.test", "google")).toEqual(rejected);
    expect(await hook(allowed, "email")).toEqual(rejected);
  });

  test("el servicio de login aplica la regla y no crea el usuario", async () => {
    const response = await fetch(new URL("/auth/v1/signup", env.SUPABASE_URL), {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: allowed, password: "clave-de-prueba" }),
    });
    expect(response.status).toBe(403);
    expect(await response.text()).toContain("email_not_allowed");
    const users = await admin`select from auth.users where email = ${allowed}`;
    expect(users).toHaveLength(0);
  });

  test("la app no puede leer la lista", async () => {
    await expect(
      runAsUser(db, crypto.randomUUID(), (tx) =>
        tx.execute(sql`select * from app_private.allowed_emails`),
      ),
    ).rejects.toThrow();
  });
});

describe("runAsUser", () => {
  const ana = crypto.randomUUID();
  const luis = crypto.randomUUID();
  const whoami = sql`select current_user as role, auth.uid() as id`;

  beforeAll(async () => {
    await admin.unsafe(`
      drop table if exists public.rls_probe;
      create table public.rls_probe (user_id uuid not null);
      alter table public.rls_probe enable row level security;
      create policy own on public.rls_probe to authenticated
        using (user_id = auth.uid()) with check (user_id = auth.uid());
      grant select, insert on public.rls_probe to authenticated;
    `);
    await admin`insert into public.rls_probe values (${ana}), (${luis})`;
  });
  afterAll(async () => {
    await admin`drop table if exists public.rls_probe`;
  });

  test("consulta con el usuario indicado y solo ve sus datos", async () => {
    const [me] = await runAsUser(db, ana, (tx) => tx.execute(whoami));
    expect(me).toEqual({ role: "authenticated", id: ana });
    const rows = await runAsUser(db, ana, (tx) =>
      tx.execute(sql`select user_id from public.rls_probe`),
    );
    expect([...rows]).toEqual([{ user_id: ana }]);
  });

  test("no puede guardar datos a nombre de otro", async () => {
    await expect(
      runAsUser(db, ana, (tx) =>
        tx.execute(sql`insert into public.rls_probe values (${luis})`),
      ),
    ).rejects.toThrow();
  });

  test("el usuario no pasa a la siguiente consulta, tampoco tras un error", async () => {
    await runAsUser(db, ana, (tx) => tx.execute(whoami));
    await runAsUser(db, ana, async () => {
      throw new Error("falla");
    }).catch(() => {});
    // Una sola conexión: es la misma que usó `ana`.
    const [role] = await app`
      select current_user as role,
             current_setting('request.jwt.claims', true) as claims`;
    expect(role?.role).toBe("app_server");
    expect(role?.claims || null).toBeNull();
  });
});

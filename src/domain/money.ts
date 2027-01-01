/** Dinero en la unidad mínima de la moneda, siempre entero. */
export type Money = number;

/** El mayor monto que acepta la base. */
export const MAX_MONEY = 999_999_999_999;

export function assertMoney(amount: number): asserts amount is Money {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`Monto inválido: ${amount}`);
  }
}

export function sum(amounts: readonly Money[]): Money {
  return amounts.reduce((total, amount) => total + amount, 0);
}

/** Reparte un total en partes enteras; lo que no divide exacto va en la última. */
export function split(total: Money, parts: number): Money[] {
  assertMoney(total);
  if (!Number.isInteger(parts) || parts < 1) {
    throw new RangeError(`Número de partes inválido: ${parts}`);
  }
  const base = Math.floor(total / parts);
  return Array.from({ length: parts }, (_, i) =>
    i === parts - 1 ? total - base * (parts - 1) : base,
  );
}

/** `$ 1.250.000`, o `-$ 1.250.000` si es negativo. */
export function formatMoney(amount: number): string {
  return `${amount < 0 ? "-" : ""}$ ${groupThousands(String(Math.abs(amount)))}`;
}

/** Deja solo los números y les pone puntos: `12a500` queda en `12.500`. */
export function groupThousands(text: string): string {
  const digits = text.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+$)/g, ".");
}

/** Monto escrito por una persona, con o sin puntos. `null` si no es válido. */
export function parseMoney(text: string): Money | null {
  const clean = text.trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(clean)) return null;
  const amount = Number(clean.replaceAll(".", ""));
  return amount <= MAX_MONEY ? amount : null;
}

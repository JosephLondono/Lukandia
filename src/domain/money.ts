/** Dinero en la unidad mínima de la moneda, siempre entero. */
export type Money = number;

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

import { z } from "zod";
import { parseMoney } from "@/domain/money";

// Validación de lo que llega de los formularios, con mensajes para la persona.

export const money = z.string().transform((text, context) => {
  const amount = parseMoney(text);
  if (amount !== null) return amount;
  context.addIssue({ code: "custom", message: "Escribe un monto válido." });
  return z.NEVER;
});

export const date = z.iso
  .date("Elige una fecha válida.")
  .refine((value) => value >= "2000-01-01" && value < "2100-01-01", {
    error: "Elige una fecha entre 2000 y 2099.",
  });

export const month = date.refine((value) => value.endsWith("-01"), {
  error: "Elige un mes válido.",
});

export const name = z
  .string()
  .trim()
  .min(1, "Escribe un nombre.")
  .max(60, "El nombre es muy largo.");

/** Un campo de fecha vacío llega como texto vacío. */
export const optionalDate = z
  .union([z.literal("").transform(() => null), date])
  .optional()
  .transform((value) => value ?? null);

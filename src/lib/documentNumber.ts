import { z } from "zod";

// This format matches the backend contract and preserves the entered value.
export const documentNumberSchema = z
  .string()
  .min(1, "El documento de identidad es obligatorio")
  .max(30, "El documento no puede superar los 30 caracteres")
  .regex(/^[A-Za-z0-9]+$/, "Ingresá solo letras sin tildes y números");

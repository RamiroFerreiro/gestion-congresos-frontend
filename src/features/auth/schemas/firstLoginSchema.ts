import { z } from "zod";
import { documentNumberSchema } from "../../../lib/documentNumber";

/**
 * Esquema de validación para el formulario de primer inicio de sesión.
 * Exige cambiar la contraseña temporal y completar documento y país.
 */
export const firstLoginSchema = z
  .object({
    currentPassword: z.string().min(1, "La contraseña actual es obligatoria"),
    newPassword: z
      .string()
      .min(8, "La nueva contraseña debe tener al menos 8 caracteres")
      .max(32, "La nueva contraseña no puede superar los 32 caracteres"),
    confirmPassword: z.string().min(1, "Confirmá la nueva contraseña"),
    documentNumber: documentNumberSchema,
    country: z.string().trim().min(1, "El país de residencia es obligatorio"),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "La nueva contraseña debe ser diferente a la actual",
    path: ["newPassword"],
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  });

export type FirstLoginFormData = z.infer<typeof firstLoginSchema>;

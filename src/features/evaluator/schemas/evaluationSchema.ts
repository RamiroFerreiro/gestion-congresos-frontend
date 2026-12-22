import { z } from "zod";

export const evaluationSchema = z
  .object({
    newStatus: z.enum(["ACCEPTED", "NEEDS_REVISION", "REJECTED"]),
    feedback: z
      .string()
      .trim()
      .max(10000, "La devolución no puede superar los 10000 caracteres."),
    correctionDays: z.string(),
  })
  .superRefine((values, context) => {
    if (values.newStatus !== "ACCEPTED" && !values.feedback) {
      context.addIssue({
        code: "custom",
        path: ["feedback"],
        message:
          "Escribí una devolución para un dictamen con observaciones o desaprobado.",
      });
    }
    if (values.newStatus === "NEEDS_REVISION" && values.correctionDays.trim()) {
      const days = Number(values.correctionDays);
      if (
        !/^[0-9]+$/.test(values.correctionDays.trim()) ||
        !Number.isSafeInteger(days) ||
        days < 1 ||
        days > 2147483647
      ) {
        context.addIssue({
          code: "custom",
          path: ["correctionDays"],
          message: "Ingresá una cantidad entera de días entre 1 y 2147483647.",
        });
      }
    }
  });

export type EvaluationFormValues = z.infer<typeof evaluationSchema>;

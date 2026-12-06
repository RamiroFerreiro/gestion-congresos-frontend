import { z } from "zod";
import type { CongressDetails, UpdateCongressRequest } from "../types/congress";

export const editDateFields = [
  { name: "registrationStartDate", label: "Inicio de inscripción" },
  { name: "registrationEndDate", label: "Fin de inscripción" },
  {
    name: "presentationStartDate",
    label: "Inicio de presentación de trabajos",
  },
  { name: "presentationEndDate", label: "Fin de presentación de trabajos" },
  { name: "startDate", label: "Inicio del congreso" },
  { name: "endDate", label: "Fin del congreso" },
] as const;

const limit = z
  .number({ error: "Ingresá un número válido." })
  .int("Ingresá un número entero.")
  .min(1, "El límite debe ser al menos 1.")
  .max(2_147_483_647, "El límite supera el máximo admitido.")
  .nullable();
const fields = {
  name: z.string().trim().min(1, "Ingresá el nombre del congreso."),
  place: z.string().trim().min(1, "Ingresá la sede del congreso."),
  contactMail: z
    .string()
    .trim()
    .min(1, "Ingresá el correo de contacto.")
    .email("Ingresá un correo válido."),
  thematicAreas: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Ingresá el nombre del área."),
      }),
    )
    .min(1, "Agregá al menos un área temática."),
  registrationStartDate: z.string(),
  registrationEndDate: z.string(),
  presentationStartDate: z.string(),
  presentationEndDate: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  maxNumberOfAuthors: limit,
  maxPapersPerMainAuthor: limit,
  minKeywords: limit,
  correctionDeadlineDays: limit,
  maxKeywords: limit,
  keywordRepetition: z.boolean(),
  singleBlind: z.boolean(),
  evaluationReleaseMode: z.enum(["IMMEDIATE", "BATCH"]),
  plannedEvaluationReleaseDate: z.string().nullable(),
};

export type EditCongressData = z.infer<z.ZodObject<typeof fields>>;
export type EditDateName =
  (typeof editDateFields)[number]["name"] | "plannedEvaluationReleaseDate";

// Validate the wire shape without applying edit rules to the initial snapshot.
export const congressEditResponseSchema = z.object({
  ...fields,
  thematicAreas: z.array(z.string()),
  name: z.string(),
  place: z.string(),
  contactMail: z.string(),
  code: z.string().min(1),
  congressId: z.number(),
  enabled: z.boolean(),
  free: z.boolean(),
  lastEvaluationReleaseDate: z.string().nullable(),
  tariffDocumentAvailable: z.boolean(),
  correctionDeadlineDays: z.number().int().min(1),
});

export function toEditCongressData(
  congress: CongressDetails,
): EditCongressData {
  const { thematicAreas, ...data } = congress;
  return { ...data, thematicAreas: thematicAreas.map((name) => ({ name })) };
}

// Compare local ISO values without UTC conversion or loss of nanosecond precision.
export function canonicalDate(value: string | null): string | null {
  if (!value) return null;
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?$/.exec(
      value,
    );
  if (!match) return null;
  const [, y, m, d, h, min, s = "00", fraction = ""] = match;
  const date = new Date(0);
  date.setUTCFullYear(Number(y), Number(m) - 1, Number(d));
  date.setUTCHours(Number(h), Number(min), Number(s), 0);
  if (
    date.getUTCFullYear() !== Number(y) ||
    date.getUTCMonth() + 1 !== Number(m) ||
    date.getUTCDate() !== Number(d) ||
    Number(h) > 23 ||
    Number(min) > 59 ||
    Number(s) > 59
  )
    return null;
  return `${y}-${m}-${d}T${h}:${min}:${s}.${fraction.padEnd(9, "0")}`;
}

export function argentinaLocalNow(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (name: string) =>
    parts.find((item) => item.type === name)!.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:${part("second")}.${String(now.getMilliseconds()).padStart(3, "0")}`;
}

export function preserveDatePrecision(
  value: string,
  original: string | null,
): string {
  return original &&
    value.slice(0, 16) === original.slice(0, 16) &&
    canonicalDate(value)
    ? original
    : value;
}

export function editCongressSchema(
  original: EditCongressData,
  now = argentinaLocalNow,
) {
  return z.object(fields).superRefine((data, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: path.split("."), message });
    if (data.minKeywords === null)
      issue("minKeywords", "Indicá un mínimo de al menos 1 palabra clave.");
    if (data.correctionDeadlineDays === null)
      issue("correctionDeadlineDays", "Indicá la cantidad de días para corregir.");
    const current = canonicalDate(now())!;
    const checkDate = (name: EditDateName) => {
      const value = canonicalDate(data[name]);
      if (!value) issue(name, "Ingresá una fecha y hora válidas.");
      else if (value !== canonicalDate(original[name]) && value <= current)
        issue(
          name,
          "Las fechas modificadas deben ser futuras. Podés conservar la fecha original sin cambios.",
        );
    };
    for (const { name } of editDateFields) checkDate(name);
    for (const [start, end, strict] of [
      ["registrationStartDate", "registrationEndDate", true],
      ["presentationStartDate", "presentationEndDate", true],
      ["startDate", "endDate", true],
      ["registrationEndDate", "startDate", false],
      ["presentationEndDate", "startDate", false],
    ] as const) {
      const before = canonicalDate(data[start]);
      const after = canonicalDate(data[end]);
      if (before && after && (after < before || (strict && after === before)))
        issue(end, strict ? "El fin debe ser posterior al inicio de la etapa." : "La etapa debe finalizar antes o al comenzar el congreso.");
    }
    if (data.evaluationReleaseMode === "BATCH")
      checkDate("plannedEvaluationReleaseDate");
    const areas = new Set<string>();
    data.thematicAreas.forEach(({ name }, index) => {
      if (areas.has(name))
        issue(`thematicAreas.${index}.name`, "El área ya está agregada.");
      areas.add(name);
    });
    if (
      data.minKeywords !== null &&
      data.maxKeywords !== null &&
      data.minKeywords > data.maxKeywords
    )
      issue("maxKeywords", "El máximo debe ser mayor o igual al mínimo.");
  });
}

export function toUpdateCongressRequest(
  data: EditCongressData,
  original: CongressDetails,
): UpdateCongressRequest {
  const wireDate = (value: string, previous: string | null) => {
    const preserved = preserveDatePrecision(value, previous);
    return preserved === previous || preserved.length !== 16
      ? preserved
      : `${preserved}:00`;
  };
  return {
    name: data.name.trim(),
    place: data.place.trim(),
    contactMail: data.contactMail.trim(),
    thematicAreas: data.thematicAreas.map(({ name }) => name.trim()),
    registrationStartDate: wireDate(
      data.registrationStartDate,
      original.registrationStartDate,
    ),
    registrationEndDate: wireDate(
      data.registrationEndDate,
      original.registrationEndDate,
    ),
    presentationStartDate: wireDate(
      data.presentationStartDate,
      original.presentationStartDate,
    ),
    presentationEndDate: wireDate(
      data.presentationEndDate,
      original.presentationEndDate,
    ),
    startDate: wireDate(data.startDate, original.startDate),
    endDate: wireDate(data.endDate, original.endDate),
    maxNumberOfAuthors: data.maxNumberOfAuthors,
    maxPapersPerMainAuthor: data.maxPapersPerMainAuthor,
    minKeywords: data.minKeywords,
    correctionDeadlineDays: data.correctionDeadlineDays!,
    maxKeywords: data.maxKeywords,
    keywordRepetition: data.keywordRepetition,
    singleBlind: data.singleBlind,
    evaluationReleaseMode: data.evaluationReleaseMode,
    plannedEvaluationReleaseDate:
      data.evaluationReleaseMode === "BATCH" &&
      data.plannedEvaluationReleaseDate
        ? wireDate(
            data.plannedEvaluationReleaseDate,
            original.plannedEvaluationReleaseDate,
          )
        : null,
    free: original.free,
  };
}

export const dateChangeWarning =
  "Al guardar se intentará notificar por correo a los participantes activos con usuarios habilitados. Revisá los plazos; no se garantiza la entrega de todos los correos.";
export const publicationHelp = {
  IMMEDIATE:
    "Las nuevas evaluaciones se publican al crearse. Cambiar desde publicación por lote no libera las evaluaciones que ya estaban pendientes.",
  BATCH:
    "Las nuevas evaluaciones quedan pendientes de liberación. La fecha configurada no publica automáticamente las evaluaciones. Las ya publicadas no vuelven a ocultarse.",
};

export interface CongressChange {
  field: keyof EditCongressData;
  label: string;
  before: string;
  after: string;
  warning?: string;
}

export function congressChanges(
  data: EditCongressData,
  original: CongressDetails,
): CongressChange[] {
  const next = toUpdateCongressRequest(data, original);
  const previous = toUpdateCongressRequest(
    toEditCongressData(original),
    original,
  );
  const changes: CongressChange[] = [];
  const labels = {
    name: "Nombre",
    place: "Sede",
    contactMail: "Correo de contacto",
    thematicAreas: "Áreas temáticas",
    maxNumberOfAuthors: "Máximo de autores",
    maxPapersPerMainAuthor: "Máximo de trabajos por autor principal",
    minKeywords: "Mínimo de palabras clave",
    correctionDeadlineDays: "Días para corregir",
    maxKeywords: "Máximo de palabras clave",
    keywordRepetition: "Validar repetición de palabras clave",
    singleBlind: "Tipo de anonimato",
    evaluationReleaseMode: "Publicación de evaluaciones",
    plannedEvaluationReleaseDate: "Fecha de publicación por lote",
    ...Object.fromEntries(
      editDateFields.map(({ name, label }) => [name, label]),
    ),
  } as Record<keyof EditCongressData, string>;
  const display = (field: keyof EditCongressData, value: unknown): string => {
    if (field === "singleBlind") return value ? "Simple ciego" : "Doble ciego";
    if (field === "evaluationReleaseMode")
      return value === "BATCH" ? "Por lote" : "Inmediata";
    if (typeof value === "boolean") return value ? "Activado" : "Desactivado";
    if (Array.isArray(value)) return value.join(", ");
    if (value === null)
      return field === "plannedEvaluationReleaseDate"
        ? "Sin fecha"
        : "Sin límite";
    if (typeof value === "string" && canonicalDate(value)) {
      const [date, time] = value.split("T");
      return `${date.split("-").reverse().join("/")} ${time.slice(0, 5)}`;
    }
    return String(value);
  };
  for (const field of Object.keys(labels) as (keyof EditCongressData)[]) {
    const before = previous[field],
      after = next[field];
    const comparable = (value: typeof before) =>
      Array.isArray(value)
        ? JSON.stringify([...value].sort())
        : JSON.stringify(value);
    if (comparable(before) === comparable(after)) continue;
    let warning: string | undefined;
    if (
      editDateFields.some(({ name }) => name === field) ||
      field === "plannedEvaluationReleaseDate"
    )
      warning = dateChangeWarning;
    if (field === "singleBlind")
      warning =
        "Este cambio afecta la visibilidad de identidades en trabajos y evaluaciones existentes según sus permisos. Volver a ocultar una identidad no revierte su exposición anterior.";
    if (field === "evaluationReleaseMode")
      warning = publicationHelp[data.evaluationReleaseMode];
    if (field === "correctionDeadlineDays")
      warning = "El nuevo plazo se aplica a evaluaciones que se liberen después de guardar. Las ya liberadas conservan su vencimiento.";
    if (
      field === "thematicAreas" &&
      original.thematicAreas.some(
        (area) => !next.thematicAreas.includes(area.trim()),
      )
    )
      warning =
        "Quitaste o renombraste áreas existentes. Puede afectar posteriores cargas o modificaciones de trabajos; no se reasignan los trabajos existentes.";
    if (
      ((field === "maxNumberOfAuthors" || field === "maxPapersPerMainAuthor" || field === "maxKeywords") &&
        typeof after === "number" &&
        (before === null || (typeof before === "number" && after < before))) ||
      (field === "minKeywords" &&
        typeof after === "number" &&
        (before === null || (typeof before === "number" && after > before))) ||
      (field === "keywordRepetition" && after === true)
    )
      warning =
        "La regla es más restrictiva y puede afectar posteriores cargas o modificaciones de trabajos. No se revalidan automáticamente los trabajos existentes.";
    if (field === "maxPapersPerMainAuthor" && typeof after === "number" && (before === null || (typeof before === "number" && after < before)))
      warning = "Los trabajos existentes se conservan. Quienes alcancen el límite no podrán crear trabajos ni recibir nuevas autorías principales hasta tener cupo.";
    changes.push({
      field,
      label: labels[field],
      before: display(field, before),
      after: display(field, after),
      warning,
    });
  }
  return changes;
}

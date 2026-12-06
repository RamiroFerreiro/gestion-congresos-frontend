import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalDate,
  congressChanges,
  congressEditResponseSchema,
  editCongressSchema,
  preserveDatePrecision,
  toEditCongressData,
  toUpdateCongressRequest,
} from "../lib/congressEdit.ts";

const congress = {
  congressId: 12,
  code: "001234",
  enabled: true,
  free: false,
  name: "Congreso de alimentos",
  place: "Lanús",
  contactMail: "contacto@example.org",
  thematicAreas: ["Alimentos", "Salud"],
  registrationStartDate: "2020-01-01T08:00:35.123456789",
  registrationEndDate: "2020-02-01T08:00:00",
  presentationStartDate: "2020-02-01T08:00:00",
  presentationEndDate: "2099-03-01T08:00:00",
  startDate: "2099-04-01T08:00:00",
  endDate: "2099-04-02T18:00:00",
  maxNumberOfAuthors: null,
  maxPapersPerMainAuthor: null,
  minKeywords: 1,
  correctionDeadlineDays: 7,
  tariffDocumentAvailable: false,
  maxKeywords: 5,
  keywordRepetition: false,
  singleBlind: false,
  evaluationReleaseMode: "BATCH",
  plannedEvaluationReleaseDate: "2020-03-01T08:00:25.123",
  lastEvaluationReleaseDate: null,
};
const original = toEditCongressData(congress);
const schema = editCongressSchema(original, () => "2026-11-30T12:00:00");
const form = (overrides = {}) => ({
  ...globalThis.structuredClone(original),
  ...overrides,
});

test("precarga preserva nulos, fechas pasadas y precisión; respuesta incompleta no obtiene defaults", () => {
  assert.equal(original.maxNumberOfAuthors, null);
  assert.equal(original.registrationStartDate, congress.registrationStartDate);
  assert.ok(schema.safeParse(form()).success);
  assert.ok(congressEditResponseSchema.safeParse(congress).success);
  assert.equal(
    congressEditResponseSchema.safeParse({
      ...congress,
      maxKeywords: undefined,
    }).success,
    false,
  );
});

test("un mínimo previo nulo se precarga, pero debe completarse antes de guardar", () => {
  const legacy = { ...congress, minKeywords: null };
  assert.ok(congressEditResponseSchema.safeParse(legacy).success);
  const legacyData = toEditCongressData(legacy);
  const legacySchema = editCongressSchema(legacyData, () => "2026-11-30T12:00:00");
  assert.equal(legacySchema.safeParse(legacyData).success, false);
  assert.ok(legacySchema.safeParse({ ...legacyData, minKeywords: 1 }).success);
  for (const value of [null, 0, -1, 1.5]) assert.equal(schema.safeParse(form({ minKeywords: value })).success, false);
});

test("fecha pasada alterada se rechaza; la original es válida y se comprueba cronología", () => {
  assert.equal(
    schema.safeParse(form({ registrationStartDate: "2020-01-02T08:00" }))
      .success,
    false,
  );
  assert.equal(
    schema.safeParse(form({ endDate: "2099-03-01T08:00" })).success,
    false,
  );
  assert.ok(schema.safeParse(form({ endDate: "2099-05-01T08:00" })).success);
});

test("no se truncan segundos al enfocar o reingresar el mismo minuto", () => {
  assert.equal(
    preserveDatePrecision("2020-01-01T08:00", congress.registrationStartDate),
    congress.registrationStartDate,
  );
  assert.equal(
    preserveDatePrecision("2020-01-01T08:01", congress.registrationStartDate),
    "2020-01-01T08:01",
  );
  const request = toUpdateCongressRequest(
    form({ registrationStartDate: "2020-01-01T08:00" }),
    congress,
  );
  assert.equal(request.registrationStartDate, congress.registrationStartDate);
  assert.equal(
    congressChanges(
      form({ registrationStartDate: "2020-01-01T08:00" }),
      congress,
    ).length,
    0,
  );
});

test("calendario y comparación conservan precisión sin depender del huso del navegador", () => {
  assert.equal(canonicalDate("2025-02-29T12:00"), null);
  assert.ok(canonicalDate("2024-02-29T12:00"));
  assert.equal(canonicalDate("2026-11-30T24:00"), null);
  assert.equal(
    canonicalDate("2026-11-30T12:00:00.123456789"),
    "2026-11-30T12:00:00.123456789",
  );
});

test("PUT completo mantiene free y omite datos bancarios e importe fijo", () => {
  const request = toUpdateCongressRequest(
    form({ name: " Nuevo nombre " }),
    congress,
  );
  assert.equal(request.name, "Nuevo nombre");
  assert.equal(request.free, false);
  assert.equal("abstractAmount" in request, false);
  assert.equal("abstractCurrency" in request, false);
  assert.equal(request.correctionDeadlineDays, 7);
  assert.equal("bankDetailRequestDTO" in request, false);
  assert.equal(request.maxNumberOfAuthors, null);
  assert.equal(request.maxPapersPerMainAuthor, null);
  assert.equal(request.registrationStartDate, congress.registrationStartDate);
  assert.equal("isFree" in request, false);
  assert.equal("code" in request, false);
  assert.equal(
    toUpdateCongressRequest(form({ endDate: "2099-05-01T08:00" }), congress)
      .endDate,
    "2099-05-01T08:00:00",
  );
});

test("el límite de autor principal se valida, envía y advierte al restringirse", () => {
  assert.ok(schema.safeParse(form({ maxPapersPerMainAuthor: 2 })).success);
  for (const value of [0, -1, 1.5]) {
    assert.equal(schema.safeParse(form({ maxPapersPerMainAuthor: value })).success, false);
  }
  const changes = congressChanges(form({ maxPapersPerMainAuthor: 2 }), congress);
  assert.match(changes.find((change) => change.field === "maxPapersPerMainAuthor").warning, /trabajos existentes se conservan/i);
  assert.equal(toUpdateCongressRequest(form({ maxPapersPerMainAuthor: 2 }), congress).maxPapersPerMainAuthor, 2);
});

test("edición acepta solapamiento y exige días de corrección positivos", () => {
  assert.ok(schema.safeParse(form({ registrationEndDate: "2099-02-15T08:00:00" })).success);
  for (const value of [null, 0, -1, 1.5]) assert.equal(schema.safeParse(form({ correctionDeadlineDays: value })).success, false);
  const changes = congressChanges(form({ correctionDeadlineDays: 5 }), congress);
  assert.match(changes.find((change) => change.field === "correctionDeadlineDays").warning, /ya liberadas conservan/);
  assert.equal(toUpdateCongressRequest(form({ correctionDeadlineDays: 5 }), congress).correctionDeadlineDays, 5);
});

test("inmediata limpia fecha y advierte de notificaciones y evaluaciones pendientes", () => {
  const data = form({
    evaluationReleaseMode: "IMMEDIATE",
    plannedEvaluationReleaseDate: null,
  });
  assert.ok(schema.safeParse(data).success);
  assert.equal(
    toUpdateCongressRequest(data, congress).plannedEvaluationReleaseDate,
    null,
  );
  const changes = congressChanges(data, congress);
  assert.match(
    changes.find((c) => c.field === "evaluationReleaseMode").warning,
    /no libera/,
  );
  assert.match(
    changes.find((c) => c.field === "plannedEvaluationReleaseDate").warning,
    /notificar/,
  );
});

test("BATCH requiere fecha; pasada intacta válida y pasada modificada inválida", () => {
  assert.equal(
    schema.safeParse(form({ plannedEvaluationReleaseDate: null })).success,
    false,
  );
  assert.equal(
    schema.safeParse(form({ plannedEvaluationReleaseDate: "2020-03-02T08:00" }))
      .success,
    false,
  );
  assert.ok(
    schema.safeParse(form({ plannedEvaluationReleaseDate: "2099-03-02T08:00" }))
      .success,
  );
});

test("endurecer límites incluyendo null y activar repetición exige advertencia; relajar no", () => {
  for (const change of [
    { maxNumberOfAuthors: 6 },
    { minKeywords: 3 },
    { maxKeywords: 4 },
    { keywordRepetition: true },
  ])
    assert.ok(congressChanges(form(change), congress).some((c) => c.warning));
  assert.equal(
    congressChanges(form({ maxKeywords: null }), congress).some(
      (c) => c.warning,
    ),
    false,
  );
  assert.equal(
    schema.safeParse(form({ minKeywords: 7, maxKeywords: 5 })).success,
    false,
  );
  assert.equal(
    schema.safeParse(form({ maxNumberOfAuthors: 1.5 })).success,
    false,
  );
});

test("quitar o renombrar área es sensible, agregar o reordenar no; se rechazan duplicados", () => {
  assert.ok(
    congressChanges(
      form({ thematicAreas: [{ name: "Alimentos" }] }),
      congress,
    )[0].warning,
  );
  assert.equal(
    congressChanges(
      form({ thematicAreas: [...original.thematicAreas, { name: "Química" }] }),
      congress,
    )[0].warning,
    undefined,
  );
  assert.deepEqual(
    congressChanges(
      form({ thematicAreas: [...original.thematicAreas].reverse() }),
      congress,
    ),
    [],
  );
  assert.equal(
    schema.safeParse(
      form({ thematicAreas: [{ name: "Salud" }, { name: " Salud " }] }),
    ).success,
    false,
  );
});

test("revertir elimina cambios y warning; cambios ordinarios no requieren confirmación", () => {
  assert.match(
    congressChanges(form({ singleBlind: true }), congress)[0].warning,
    /no revierte/,
  );
  assert.deepEqual(congressChanges(form(), congress), []);
  assert.equal(
    congressChanges(form({ name: "Otro" }), congress)[0].warning,
    undefined,
  );
});

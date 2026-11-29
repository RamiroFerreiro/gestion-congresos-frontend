import test from "node:test";
import assert from "node:assert/strict";
import { createPaperSubmissionSchema } from "../schemas/paperSubmissionSchema.ts";

const rules = { thematicAreas: ["Salud"], minKeywords: 2, maxKeywords: 3, keywordRepetition: false };
const values = { title: "Estudio clínico", thematicArea: "Salud", summary: "<p>Resumen</p>", keywords: ["vacunas"] };

test("el borrador admite una etiqueta y el envío exige el mínimo", () => {
  assert.equal(createPaperSubmissionSchema(rules).safeParse(values).success, true);
  assert.equal(createPaperSubmissionSchema(rules, { enforceMinimumKeywords: true }).safeParse(values).success, false);
});

test("se rechazan duplicados incluso con variaciones de espacios y mayúsculas", () => {
  const schema = createPaperSubmissionSchema(rules);
  assert.equal(schema.safeParse({ ...values, keywords: ["Salud pública", "  salud   PÚBLICA  "] }).success, false);
});

test("se rechaza superar el máximo", () => {
  assert.equal(createPaperSubmissionSchema(rules).safeParse({ ...values, keywords: ["a", "b", "c", "d"] }).success, false);
});

test("keywordRepetition false prohíbe coincidencias en el título", () => {
  assert.equal(createPaperSubmissionSchema(rules).safeParse({ ...values, keywords: ["clínico"] }).success, false);
});

test("keywordRepetition true permite coincidencias en el título", () => {
  assert.equal(createPaperSubmissionSchema({ ...rules, keywordRepetition: true }).safeParse({ ...values, keywords: ["clínico"] }).success, true);
});

test("un congreso con máximo uno admite una etiqueta de reemplazo", () => {
  const single = { ...rules, minKeywords: 1, maxKeywords: 1 };
  assert.equal(createPaperSubmissionSchema(single).safeParse({ ...values, keywords: ["nueva"] }).success, true);
});

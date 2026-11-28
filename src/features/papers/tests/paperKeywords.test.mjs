import test from "node:test";
import assert from "node:assert/strict";
import { planKeywordChanges } from "../utils/paperKeywords.ts";
import { createPaperSubmissionSchema } from "../schemas/paperSubmissionSchema.ts";

const rules = { thematicAreas: ["Salud"], minKeywords: 2, maxKeywords: 3, keywordRepetition: true };
const values = { title: "Estudio clínico", thematicArea: "Salud", summary: "<p>Resumen</p>", keywords: ["vacunas"] };

test("el borrador admite una etiqueta y el envío exige el mínimo", () => {
  assert.equal(createPaperSubmissionSchema(rules).safeParse(values).success, true);
  assert.equal(createPaperSubmissionSchema(rules, { enforceMinimumKeywords: true }).safeParse(values).success, false);
});

test("se rechazan duplicados, máximo excedido y repetición en título", () => {
  const schema = createPaperSubmissionSchema(rules);
  for (const keywords of [["Vacunas", " vacunas "], ["a", "b", "c", "d"], ["clínico"]]) {
    assert.equal(schema.safeParse({ ...values, keywords }).success, false);
  }
});

test("reemplaza la única etiqueta agregando antes de quitar", () => {
  assert.deepEqual(planKeywordChanges(["anterior"], ["nueva"], 3), [
    { type: "add", keyword: "nueva" },
    { type: "remove", keyword: "anterior" },
  ]);
});

test("respeta el máximo al reemplazar con la lista llena", () => {
  assert.deepEqual(planKeywordChanges(["a", "b"], ["c", "d"], 2), [
    { type: "remove", keyword: "a" },
    { type: "add", keyword: "c" },
    { type: "remove", keyword: "b" },
    { type: "add", keyword: "d" },
  ]);
});

test("señala el reemplazo imposible si el máximo es uno", () => {
  assert.equal(planKeywordChanges(["anterior"], ["nueva"], 1), null);
  assert.deepEqual(planKeywordChanges(["actual"], [" ACTUAL "], 1), []);
});

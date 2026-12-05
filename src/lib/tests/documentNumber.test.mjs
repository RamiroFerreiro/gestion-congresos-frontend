import test from "node:test";
import assert from "node:assert/strict";
import { documentNumberSchema } from "../documentNumber.ts";

test("conserva documentos numéricos con ceros y documentos alfanuméricos", () => {
  for (const value of ["00123456", "AB123456", "ab0123", "A".repeat(30)]) {
    assert.equal(documentNumberSchema.parse(value), value);
  }
});

test("rechaza documentos vacíos, espacios, símbolos, tildes y valores extensos", () => {
  for (const value of [
    "",
    " ",
    " AB123",
    "AB 123",
    "AB-123",
    "Á123",
    "A".repeat(31),
  ]) {
    assert.equal(documentNumberSchema.safeParse(value).success, false, value);
  }
});

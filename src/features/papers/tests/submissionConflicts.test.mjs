import test from "node:test";
import assert from "node:assert/strict";
import { isPendingCoauthorshipConflict } from "../utils/submissionConflicts.ts";

test("distingue solicitudes pendientes de otros conflictos 409", () => {
  assert.equal(isPendingCoauthorshipConflict(409, "Para enviar el trabajo, debe confirmar el descarte de todas las solicitudes pendientes."), true);
  assert.equal(isPendingCoauthorshipConflict(409, "Se alcanzó el límite de trabajos con autoría principal para este congreso."), false);
  assert.equal(isPendingCoauthorshipConflict(409, undefined), false);
  assert.equal(isPendingCoauthorshipConflict(400, "confirmar el descarte de todas las solicitudes pendientes"), false);
});

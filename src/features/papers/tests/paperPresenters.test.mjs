import test from "node:test";
import assert from "node:assert/strict";
import { acceptedAuthorSnapshot, presenterUpdates } from "../utils/paperPresenters.ts";

const authors = [
  { userCode: "principal", authorOrder: 1, presentator: true, status: "ACCEPTED" },
  { userCode: "coautor", authorOrder: 2, presentator: false, status: "ACCEPTED" },
  { userCode: "pendiente", authorOrder: null, presentator: false, status: "PENDING" },
];

test("el envío conserva orden y permite que sólo presente un coautor aceptado", () => {
  assert.deepEqual(presenterUpdates(authors, ["coautor", "pendiente"]), [
    { userCode: "principal", authorOrder: 1, isPresentator: false },
    { userCode: "coautor", authorOrder: 2, isPresentator: true },
  ]);
});

test("el orden elegido y los presentadores se envían juntos sin solicitudes pendientes", () => {
  const conOtroCoautor = [...authors, { userCode: "otro", authorOrder: 3, presentator: true, status: "ACCEPTED" }];
  assert.deepEqual(presenterUpdates(conOtroCoautor, ["coautor"], ["principal", "otro", "coautor"]), [
    { userCode: "principal", authorOrder: 1, isPresentator: false },
    { userCode: "otro", authorOrder: 2, isPresentator: false },
    { userCode: "coautor", authorOrder: 3, isPresentator: true },
  ]);
});

test("detecta cambios remotos en autores, orden o presentadores aceptados", () => {
  const baseline = acceptedAuthorSnapshot(authors);
  assert.equal(baseline, acceptedAuthorSnapshot([...authors].reverse()));
  assert.notEqual(baseline, acceptedAuthorSnapshot(authors.slice(0, 1)));
  assert.notEqual(baseline, acceptedAuthorSnapshot(authors.map((a) => a.userCode === "coautor" ? { ...a, presentator: true } : a)));
  assert.notEqual(baseline, acceptedAuthorSnapshot(authors.map((a) => a.userCode === "coautor" ? { ...a, authorOrder: 3 } : a)));
});

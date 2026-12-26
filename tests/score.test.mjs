// Ejecutar con: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseScore, finalHundredths, formatHundredths, formatScore, toTenths, formatTenths,
} from "../js/lib/score.js";

test("parseScore acepta punto, coma, enteros y el rango 0.1–10.0", () => {
  assert.equal(parseScore("9.5"), 95);
  assert.equal(parseScore("9,5"), 95);
  assert.equal(parseScore("7"), 70);
  assert.equal(parseScore("0.1"), 1);
  assert.equal(parseScore(".5"), 5);
  assert.equal(parseScore("10"), 100);
  assert.equal(parseScore("10.0"), 100);
  assert.equal(parseScore("  8.3 "), 83);
});

test("parseScore: vacío es null; inválido o fuera de rango es NaN", () => {
  assert.equal(parseScore(""), null);
  assert.equal(parseScore("   "), null);
  assert.ok(Number.isNaN(parseScore("0")));
  assert.ok(Number.isNaN(parseScore("0.0")));
  assert.ok(Number.isNaN(parseScore("10.1")));
  assert.ok(Number.isNaN(parseScore("11")));
  assert.ok(Number.isNaN(parseScore("8.55")));
  assert.ok(Number.isNaN(parseScore("-1")));
  assert.ok(Number.isNaN(parseScore("abc")));
  assert.ok(Number.isNaN(parseScore(".")));
});

test("8.975 se redondea a 8.98 (ejemplo de la SPEC)", () => {
  // 0.5·9.0 + 0.35·8.5 + 0.15·10.0 = 8.975
  assert.equal(formatHundredths(finalHundredths(90, 85, 100)), "8.98");
});

test("extremos: todo 0.1 y todo 10.0", () => {
  assert.equal(formatHundredths(finalHundredths(1, 1, 1)), "0.10");
  assert.equal(formatHundredths(finalHundredths(100, 100, 100)), "10.00");
});

test("casos donde la coma flotante fallaría", () => {
  // 4.05 + 2.555 + 1.485 = 8.09 (en float da 8.089999…)
  assert.equal(formatHundredths(finalHundredths(81, 73, 99)), "8.09");
  // 0.5*1.0 + 0.35*0.1 + 0.15*0.1 = 0.55
  assert.equal(formatHundredths(finalHundredths(10, 1, 1)), "0.55");
  // 0.5*0.1 + 0.35*0.1 + 0.15*0.2 = 0.115 → 0.12 (half-up)
  assert.equal(formatHundredths(finalHundredths(1, 1, 2)), "0.12");
});

test("formatScore y conversiones desde la base", () => {
  assert.equal(formatScore(8.98), "8.98");
  assert.equal(formatScore(10), "10.00");
  assert.equal(formatScore("7.5"), "7.50");
  assert.equal(formatScore(null), "");
  assert.equal(toTenths(9.5), 95);
  assert.equal(toTenths("8.3"), 83);
  assert.equal(toTenths(null), null);
  assert.equal(formatTenths(95), "9.5");
  assert.equal(formatTenths(100), "10.0");
});

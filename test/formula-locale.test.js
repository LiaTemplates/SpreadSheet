import assert from "node:assert/strict";
import { test } from "node:test";
import formula from "@jspreadsheet/formula";
import { prepareFormula, shiftFormula } from "../src/formula-locale.js";

function calculate(source, cells, locale) {
  return formula(prepareFormula(source, locale).expression.slice(1), cells);
}

test("German names, booleans and decimals are translated without changing quoted text", () => {
  const source = '=WENN(FALSCH;"SUMME(1;2) und WAHR";RUNDEN(1,25;1))';
  assert.equal(prepareFormula(source).expression, '=IF(FALSE(),"SUMME(1;2) und WAHR",ROUND(1.25,1))');
  assert.equal(calculate(source), 1.3);
  assert.equal(calculate('=RUNDEN(1,25;1)+0,5'), 1.8);
  assert.equal(calculate('=1,5+2,5'), 4);
  assert.equal(calculate('=ABS(-1,5)', {}, 'de-DE'), 1.5);
  assert.equal(calculate('=ROUND(1.25,1)'), 1.3);
  assert.equal(calculate('=SUM(1,2)'), 3);
});

test("ranges stay two-dimensional and contribute all cell dependencies", () => {
  const cells = { A1: 2, A2: 3, A3: 4, B1: 5, B2: 7, B3: 9 };
  const source = '=SVERWEIS(3;$A$1:$B$3;2;FALSCH)';
  const { references } = prepareFormula(source);
  assert.deepEqual(references, ["A1", "B1", "A2", "B2", "A3", "B3"]);
  assert.equal(calculate(source, cells), 7);
  assert.equal(calculate('=ZÄHLENWENN(A1:A3;">2")', cells), 2);
  assert.equal(calculate('=SUMMEWENN(A1:A3;">2";B1:B3)', cells), 16);
  assert.equal(calculate('=STABW.S(A1:A3)', cells), 1);
  assert.deepEqual(prepareFormula('=LOG10(100)+LÄNGE("A1:B3")').references, []);
});

test("formula fill shifts relative reference axes and preserves locked axes", () => {
  assert.equal(shiftFormula("=B$2+$A3", 5, 0), "=G$2+$A3");
  assert.equal(shiftFormula("=G$2+$A3", 0, 4), "=G$2+$A7");
  assert.equal(shiftFormula('=SUMME($B3:C$5;1,5)+L\u00c4NGE("A1")+$A$1', 1, 2),
    '=SUMME($B5:D$5;1,5)+L\u00c4NGE("A1")+$A$1');
  assert.equal(shiftFormula("=ANZAHL2(AA1)+A1!B2", 1, 1), "=ANZAHL2(AB2)+A1!C3");
  assert.equal(shiftFormula("=A1+$B$2", -1, 0), "=#REF!+$B$2");
});

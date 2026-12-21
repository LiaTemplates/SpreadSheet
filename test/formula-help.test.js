import assert from "node:assert/strict";
import { test } from "node:test";
import { getFormulaHint } from "../src/formula-help.js";
import { completeFormula, suggestFormulas } from "../src/formula-suggestions.js";

function atCaret(marked, locale) {
  const caret = marked.indexOf("|");
  return getFormulaHint(marked.replace("|", ""), caret, locale);
}

function activeArgument(marked, locale) {
  const hint = atCaret(marked, locale);
  return [hint.name, hint.labels[hint.selected], hint.separator];
}

test("formula help follows the caret through a nested call", () => {
  assert.deepEqual(activeArgument('=WENN(|A1>0;RUNDEN(A1;2);0)'), ["WENN", "Bedingung", ";"]);
  assert.deepEqual(activeArgument('=WENN(A1>0;RUNDEN(A1;|2);0)'), ["RUNDEN", "Anzahl_Stellen", ";"]);
  assert.deepEqual(activeArgument('=WENN(A1>0;RUNDEN(A1;2)|;0)'), ["WENN", "Dann_Wert", ";"]);
  assert.deepEqual(activeArgument('=WENN(A1>0;RUNDEN(A1;2);|0)'), ["WENN", "[Sonst_Wert]", ";"]);
  assert.equal(atCaret('=WENN(A1>0;RUNDEN(A1;2);0)|'), null);
});

test("number tokens share the evaluator's locale and respect the caret offset", () => {
  assert.deepEqual(activeArgument("=RUNDEN(1,|25;2)"), ["RUNDEN", "Zahl", ";"]);
  assert.deepEqual(activeArgument("=ROUND(1.25,|2)"), ["ROUND", "num_digits", ","]);
  assert.deepEqual(activeArgument("=ROUND(1|,2)"), ["ROUND", "number", ","]);
  assert.deepEqual(activeArgument("=ROUND(A1,|2)"), ["ROUND", "num_digits", ","]);
  assert.deepEqual(activeArgument("=ABS(-1,|5)", "de-DE"), ["ABS", "Zahl", ";"]);
});

test("quoted text and grouped values keep their separators within the current argument", () => {
  assert.deepEqual(activeArgument('=WENN(A1="a;|b";1;0)'), ["WENN", "Bedingung", ";"]);
  assert.deepEqual(activeArgument("=WENN((A1>2)|;1;0)"), ["WENN", "Bedingung", ";"]);
  assert.deepEqual(activeArgument("=SUMME([1;|2];3)"), ["SUMME", "Zahl1", ";"]);
  assert.deepEqual(activeArgument("=Z\u00c4HLENWENN(A1:A3;|\">1\")"), ["Z\u00c4HLENWENN", "Suchkriterium", ";"]);
});

test("the help previews known names and handles repeatable and undocumented signatures", () => {
  assert.deepEqual(activeArgument("=WENN|"), ["WENN", "Bedingung", ";"]);
  assert.equal(atCaret("=A1|"), null);
  assert.equal(atCaret("A1|"), null);
  const sum = atCaret("=SUMME(1;2;3;|");
  assert.equal(sum.labels[sum.selected], "[Zahl2]");
  assert.equal(sum.position, "Argument 4");
  const count = atCaret('=Z\u00c4HLENWENNS(A:A;">=2";B:B;"ja";|');
  assert.equal(count.labels[count.selected], "[Kriterienbereich2]");
  assert.equal(count.position, "Argument 5");
  assert.deepEqual(activeArgument("=KGR\u00d6SSTE(A1:A3;|"), ["KGR\u00d6SSTE", "Argument 2", ";"]);
});

function suggestionsAt(marked, locale) {
  const caret = marked.indexOf("|");
  return suggestFormulas(marked.replace("|", ""), caret, locale);
}

test("function suggestions filter unfinished names and prefer the workbook language", () => {
  assert.equal(suggestionsAt("=mIt|", "de-DE").matches[0], "MITTELWERT");
  assert.equal(suggestionsAt("=su|", "de-DE").matches[0], "SUMME");
  assert.equal(suggestionsAt("=su|", "en-US").matches[0], "SUM");
  assert.equal(suggestionsAt("=sum|", "de-DE").matches[0], "SUM");
  assert.equal(suggestionsAt("=zahl|", "de-DE").matches[0], "Z\u00c4HLENWENN");
  assert.ok(suggestionsAt("=A|").matches.length <= 7);
  assert.equal(suggestionsAt("=XLOOK|"), null);
});

test("suggestions stay within unfinished function names in formula expressions", () => {
  assert.equal(suggestionsAt("=|"), null);
  assert.equal(suggestionsAt("Unfinished=mit|"), null);
  assert.equal(suggestionsAt('=WENN(A1="MIT|";1;0)'), null);
  assert.equal(suggestionsAt("='MIT|'!A1"), null);
  assert.equal(suggestionsAt("=Tabelle!MIT|"), null);
  assert.equal(suggestionsAt("=SUMME(A1:MIT|)"), null);
  assert.equal(suggestionsAt("=SUMME($MIT|)"), null);
  assert.equal(suggestionsAt("=SUMME(A1|)"), null);
  assert.equal(suggestionsAt("=SUMME(|A1)"), null);
  assert.equal(suggestionsAt("=WENN(A1>0;ru|;0)").matches[0], "RUNDEN");
});

test("completion replaces the full token and leaves following arguments in place", () => {
  const options = suggestionsAt("=WENN(A1>0;ru|;0)");
  assert.deepEqual(completeFormula(options, "RUNDEN"), { start: 11, end: 13, text: "RUNDEN(", caret: 18 });

  const withOpening = suggestionsAt("=mit|err    (A1:A3)");
  assert.deepEqual(completeFormula(withOpening, "MITTELWERT"), {
    start: 1, end: 7, text: "MITTELWERT", caret: 16,
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { markExerciseCells, matchesCellAnswers, prepareCellExercise } from "../src/cell-quiz.js";

test("a cell quiz checks every value at its specified coordinate", () => {
  const { liaCellExercise } = prepareCellExercise({
    answers: { "B3:C4": [[-12, 39], [-54, -3]], E1: "fertig" },
  });
  const worksheet = [
    ["", "", "", "", "fertig"],
    ["", -30, 21],
    [18, "-12", "39"],
    [-24, -54, -3],
  ];
  const valueAt = (x, y) => worksheet[y]?.[x];
  assert.equal(matchesCellAnswers(liaCellExercise, valueAt), true);
  worksheet[3][2] = "";
  assert.equal(matchesCellAnswers(liaCellExercise, valueAt), false);
  worksheet[3].splice(1, 2, -3, -54);
  assert.equal(matchesCellAnswers(liaCellExercise, valueAt), false);
});

test("partial feedback reports all target cells after an earlier mismatch", () => {
  const { liaCellExercise } = prepareCellExercise({ answers: { "A1:B2": [[3, 5], [0, false]] } });
  const worksheet = [[4, "5"], ["", false]];
  const results = [];
  const matches = matchesCellAnswers(liaCellExercise, (x, y) => worksheet[y][x], (x, y, correct) => {
    results.push([x, y, correct]);
  });
  assert.equal(matches, false);
  assert.deepEqual(results, [[0, 0, false], [1, 0, true], [0, 1, false], [1, 1, true]]);
});

test("answers and protected ranges expand the worksheet and keep existing options", () => {
  const original = {
    minDimensions: [10, 4], defaultColWidth: 75,
    answers: { "$B$3:G7": Array.from({ length: 5 }, () => [1, 2, 3, 4, 5, 6]) },
    readOnly: ["A1:A7", "C2:B2"],
  };
  const sheet = prepareCellExercise(original);
  assert.deepEqual(sheet.minDimensions, [10, 7]);
  assert.deepEqual(original.minDimensions, [10, 4]);
  assert.equal(sheet.defaultColWidth, 75);
  assert.equal(sheet.allowInsertRow, false);
  assert.equal(sheet.columnSorting, false);
  assert.deepEqual(sheet.liaCellExercise.locked[1], { left: 1, top: 1, right: 2, bottom: 1 });
  const unrestricted = { minDimensions: [3, 3] };
  assert.equal(prepareCellExercise(unrestricted), unrestricted);
});

test("read-only ranges mark given cells without removing their ability to occupy quiz positions", () => {
  const options = prepareCellExercise({ answers: { "A1:B1": [[0, 7]] }, readOnly: ["A1"] });
  const cells = [{ classList: new Set() }, { classList: new Set() }];
  const locked = [];
  markExerciseCells({
    options,
    getCellFromCoords: (x) => cells[x],
    setReadOnly: (cell, state) => { if (state) locked.push(cell); },
  });
  assert.deepEqual(locked, [cells[0]]);
  assert.ok(cells[0].classList.has("lia-exercise-locked"));
  assert.ok(cells[1].classList.has("lia-exercise-answer"));
  assert.equal(matchesCellAnswers(options.liaCellExercise, (x) => [0, "7"][x]), true);
});

test("an invalid target area or missing expected value reports a configuration error", () => {
  assert.throws(() => prepareCellExercise({ answers: { "B3:C4": [[1, 2]] } }), /match its size/);
  assert.throws(() => prepareCellExercise({ answers: { "A1:B1": [[, 2]] } }), /match its size/);
  assert.throws(() => prepareCellExercise({ answers: { A1: "" } }), /match its size/);
  assert.throws(() => prepareCellExercise({ readOnly: ["B0"] }), /Invalid spreadsheet cell/);
  assert.throws(() => prepareCellExercise({ readOnly: "A1" }), /must list cells/);
});

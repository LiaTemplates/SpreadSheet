import formula from "@jspreadsheet/formula";
import { isAnswerValue, matchesAnswer } from "./sequence-quiz.js";

const addressPattern = /^\$?[A-Z]+\$?[1-9]\d*$/i;

function cellBounds(range) {
  const addresses = typeof range === "string" ? range.split(":").map((address) => address.trim()) : [];
  if (!addresses.length || addresses.length > 2 || !addresses.every((address) => addressPattern.test(address))) {
    throw new Error('Invalid spreadsheet cell or range: ' + range);
  }
  const [first, last = first] = addresses.map((address) =>
    formula.getCoordsFromColumnName(address.replaceAll("$", "").toUpperCase())
  );
  if (!first?.every(Number.isSafeInteger) || !last?.every(Number.isSafeInteger)) {
    throw new Error('Invalid spreadsheet cell or range: ' + range);
  }
  const [x1, y1] = first;
  const [x2, y2] = last;
  return { left: Math.min(x1, x2), top: Math.min(y1, y2), right: Math.max(x1, x2), bottom: Math.max(y1, y2) };
}

function prepareAnswers(answers) {
  if (answers === undefined) return [];
  if (!answers || typeof answers !== "object" || Array.isArray(answers) || !Object.keys(answers).length) {
    throw new Error('Worksheet "answers" must map cells or ranges to expected values.');
  }

  return Object.entries(answers).map(([range, values]) => {
    const bounds = cellBounds(range);
    const { left, right, top, bottom } = bounds;
    const matrix = left === right && top === bottom && !Array.isArray(values) ? [[values]] : values;
    if (!Array.isArray(matrix) || matrix.length !== bottom - top + 1 || ![...matrix].every((row) =>
      Array.isArray(row) && row.length === right - left + 1 && [...row].every(isAnswerValue)
    )) {
      throw new Error('Values for "' + range + '" must match its size and contain only numbers, text or booleans.');
    }
    return { ...bounds, values: matrix.map((row) => row.map((value) => typeof value === "string" ? value.trim().normalize() : value)) };
  });
}

export function prepareCellExercise(options) {
  if (options.answers === undefined && options.readOnly === undefined) return options;
  const { answers, readOnly = [], ...worksheet } = options;
  if (!Array.isArray(readOnly)) throw new Error('Worksheet "readOnly" must list cells or ranges.');
  const required = prepareAnswers(answers);
  const locked = readOnly.map(cellBounds);
  if (!required.length && !locked.length) return worksheet;

  const minDimensions = [...(worksheet.minDimensions ?? [0, 0])];
  for (const { right, bottom } of [...required, ...locked]) {
    minDimensions[0] = Math.max(minDimensions[0] ?? 0, right + 1);
    minDimensions[1] = Math.max(minDimensions[1] ?? 0, bottom + 1);
  }
  return {
    ...worksheet,
    minDimensions,
    allowDeleteColumn: false,
    allowDeleteRow: false,
    allowInsertColumn: false,
    allowInsertRow: false,
    columnDrag: false,
    columnSorting: false,
    rowDrag: false,
    liaCellExercise: { required, locked },
  };
}

export function matchesCellAnswers(exercise, valueAt, reportCell) {
  let matches = true;
  for (const { left, top, values } of exercise.required) {
    for (const [row, answers] of values.entries()) {
      for (const [column, expected] of answers.entries()) {
        const x = left + column;
        const y = top + row;
        const correct = matchesAnswer(valueAt(x, y), expected);
        if (!correct && !reportCell) return false;
        matches &&= correct;
        reportCell?.(x, y, correct);
      }
    }
  }
  return matches;
}

export function markExerciseCells(worksheet) {
  const exercise = worksheet.options.liaCellExercise;
  if (!exercise) return;

  for (const [ranges, locked] of [[exercise.required, false], [exercise.locked, true]]) {
    for (const { left, right, top, bottom } of ranges) {
      for (let y = top; y <= bottom; y += 1) {
        for (let x = left; x <= right; x += 1) {
          const cell = worksheet.getCellFromCoords(x, y);
          if (!cell) continue;
          cell.classList.add(locked ? "lia-exercise-locked" : "lia-exercise-answer");
          if (locked) worksheet.setReadOnly(cell, true);
        }
      }
    }
  }
}

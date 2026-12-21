const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const decimal = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;

export function isAnswerValue(value) {
  return typeof value === "boolean" || Number.isFinite(value) || (typeof value === "string" && value.trim().length > 0);
}

export function prepareSequence(sequence) {
  if (!Array.isArray(sequence) || !sequence.length || !sequence.every(isAnswerValue)) {
    throw new Error('A spreadsheet quiz needs a nonempty "sequence" of numbers, text or booleans.');
  }
  return sequence.map((value) => typeof value === "string" ? value.trim().normalize() : value);
}

export function matchesAnswer(value, expected) {
  const text = typeof value === "string" ? value.trim().normalize() : undefined;
  if (typeof expected === "number") {
    return value === expected || text !== undefined && decimal.test(text) && Number(text.replace(",", ".")) === expected;
  }
  if (typeof expected === "boolean" && text !== undefined) {
    return (expected ? ["true", "wahr"] : ["false", "falsch"]).includes(text.toLowerCase());
  }
  return typeof expected === "string" ? text === expected : value === expected;
}

export function containsSequence(rows, sequence) {
  if (!sequence.length) return false;
  return rows.some((row, y) => row.some((value, x) => matchesAnswer(value, sequence[0]) &&
    directions.some(([dx, dy]) => sequence.every((expected, index) =>
      matchesAnswer(rows[y + index * dy]?.[x + index * dx], expected)
    ))
  ));
}

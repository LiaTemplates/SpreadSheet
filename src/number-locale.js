const pointDecimal = /^[+-]?(?:\d+\.\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const commaDecimal = /^[+-]?(?:\d+,\d*|,\d+)(?:e[+-]?\d+)?$/i;

const groupedInteger = /^[+-]?[1-9]\d{0,2},\d{3}$/;
const groupedCommaDecimal = /^[+-]?[1-9]\d{0,2}(?:\.\d{3})+,\d+(?:e[+-]?\d+)?$/i;
const floatingPointTail = /\.\d*(?:0{6}|9{6})\d{0,2}(?:e[+-]?\d+)?$/i;

export function isGermanLocale(locale) {
  return typeof locale === "string" && /^de(?:-|$)/i.test(locale.trim());
}

export function usesDecimalComma(decimalComma, column) {
  return decimalComma && !column?.mask && !column?.format && !column?.locale &&
    column?.decimal !== "." && column?.type !== "html";
}

export function formatDecimalComma(value, castText) {
  if (typeof value === "number") return String(value).replace(".", ",");
  if (castText && typeof value === "string" && pointDecimal.test(value.trim())) {
    return value.replace(".", ",");
  }
  return value;
}

export function parseDecimalComma(value, column, preferDecimalComma) {
  if (typeof value !== "string" || column?.decimal === "." || column?.type === "html") return value;

  const text = value.trim();
  if (groupedCommaDecimal.test(text)) return Number(text.replaceAll(".", "").replace(",", "."));
  if (!commaDecimal.test(text)) return value;
  if (column?.decimal === "," || usesDecimalComma(preferDecimalComma, column) || !groupedInteger.test(text)) {
    return Number(text.replace(",", "."));
  }
  return value;
}

export function cleanFormulaResult(value) {
  if (typeof value === "number" && floatingPointTail.test(String(value))) {
    const rounded = Number(value.toPrecision(15));
    if (Math.abs(value - rounded) <= Math.abs(value) * Number.EPSILON) return rounded;
  }
  return value;
}

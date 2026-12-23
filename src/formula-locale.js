import formula from "@jspreadsheet/formula";
import { isGermanLocale } from "./number-locale.js";
import germanNames from "./locales/de-DE.json" with { type: "json" };

const formulaTokens = /(?<literal>"(?:[^"]|"")*(?:"|$)|'(?:[^']|'')*(?:'|$))|(?<name>\$?[\p{L}_][\p{L}\d_.$]*)|(?<number>(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[Ee][+-]?\d+)?)|\S/gu;
const cellAddress = /^(\$?)([A-Z]+)(\$?)([1-9]\d*)$/i;
const engineNames = { "STDEV.S": "STDEVS", "STDEV.P": "STDEVP", "VAR.S": "VARS", "VAR.P": "VARP" };

function usesDecimalComma(tokens, locale) {
  const language = typeof locale === "string" ? locale.toLowerCase().split("-")[0] : undefined;
  if (isGermanLocale(locale)) return true;
  if (language === "en") return false;

  let hasFunction = false;
  let hasDecimalComma = false;
  for (const [index, token] of tokens.entries()) {
    if (token[0] === ";") return true;
    if (token.groups.number?.includes(",")) hasDecimalComma = true;
    if (!token.groups.name) continue;

    const name = token.groups.name.toUpperCase();
    const isFunction = tokens[index + 1]?.[0] === "(";
    if (name === "WAHR" || name === "FALSCH" || (isFunction && Object.prototype.hasOwnProperty.call(germanNames, name))) return true;
    if (isFunction) hasFunction = true;
  }
  return hasDecimalComma && !hasFunction;
}

export function scanFormula(source, locale) {
  const tokens = [...source.matchAll(formulaTokens)];
  return { tokens, decimalComma: usesDecimalComma(tokens, locale) };
}

export function englishFormulaName(name) {
  return germanNames[name] ?? name;
}

export function shiftFormula(source, columns, rows) {
  if (!columns && !rows) return source;
  const tokens = [...source.matchAll(formulaTokens)];
  let result = "";
  let offset = 0;
  for (const [index, token] of tokens.entries()) {
    const address = token.groups.name?.match(cellAddress);
    const next = tokens[index + 1]?.[0];
    if (!address || next === "(" || next === "!") continue;

    const [, fixedColumn, column, fixedRow, row] = address;
    const [x, y] = formula.getCoordsFromColumnName(column.toUpperCase() + row);
    const targetX = x + (fixedColumn ? 0 : columns);
    const targetY = y + (fixedRow ? 0 : rows);
    let shifted = "#REF!";
    if (targetX >= 0 && targetY >= 0) {
      const [, , letters, , digits] = formula.getColumnNameFromCoords(targetX, targetY).match(cellAddress);
      shifted = fixedColumn + letters + fixedRow + digits;
    }
    result += source.slice(offset, token.index) + shifted;
    offset = token.index + token[0].length;
  }
  return result + source.slice(offset);
}

export function prepareFormula(source, locale) {
  const { tokens, decimalComma } = scanFormula(source, locale);
  const references = new Set();
  let expression = "";
  let offset = 0;

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const previous = tokens[index - 1]?.[0];
    const next = tokens[index + 1]?.[0];
    const isFunction = next === "(";
    let value = token[0];
    expression += source.slice(offset, token.index);
    offset = token.index + value.length;

    if (token.groups.name) {
      const name = value.toUpperCase();
      if (isFunction) {
        const translated = englishFormulaName(name);
        value = engineNames[translated] ?? translated;
      } else if (previous !== "!" && next !== "!") {
        const translated = englishFormulaName(name);
        if (translated === "TRUE" || translated === "FALSE") {
          value = translated + "()";
        } else if (cellAddress.test(name)) {
          const first = name.replaceAll("$", "");
          const last = next === ":" ? tokens[index + 2] : undefined;
          if (last && cellAddress.test(last[0]) && tokens[index + 3]?.[0] !== "(") {
            // Give the evaluator a matrix without losing the references used by recalculation.
            const rows = formula.getTokensFromRange(first + ":" + last[0].toUpperCase().replaceAll("$", ""));
            value = "[" + rows.map((row) => {
              for (const address of row) references.add(address);
              return "[" + row.join(",") + "]";
            }).join(",") + "]";
            offset = last.index + last[0].length;
            index += 2;
          } else {
            value = first;
            references.add(first);
          }
        }
      }
    } else if (decimalComma && token.groups.number) {
      value = value.replace(",", ".");
    } else if (value === ";") {
      value = ",";
    }

    expression += value;
  }

  return { expression: expression + source.slice(offset), references: [...references], decimalComma };
}

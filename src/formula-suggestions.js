import { scanFormula } from "./formula-locale.js";
import { formulaSignatures } from "./formula-signatures.js";
import germanNames from "./locales/de-DE.json" with { type: "json" };

const argumentStart = new Set(["=", "(", "[", "{", ";", ",", "+", "-", "*", "/", "^", "&", "<", ">"]);
const fold = (name) => name.toUpperCase().normalize("NFD").replace(/\p{M}/gu, "");
const english = new Set(Object.keys(formulaSignatures));
const aliases = Object.entries(germanNames).filter(([alias, name]) => alias !== name && english.has(name));
const localized = new Set(aliases.map(([, name]) => name));
const german = new Set([
  ...aliases.map(([alias]) => alias),
  ...[...english].filter((name) => !localized.has(name)),
]);
const names = [...new Set([...german, ...english])];
const catalog = (preferred) => names
  .map((name) => ({ name, folded: fold(name), preferred: preferred.has(name) }))
  .sort((a, b) => Number(b.preferred) - Number(a.preferred) ||
    a.name.length - b.name.length || a.name.localeCompare(b.name));
const germanFirst = catalog(german);
const englishFirst = catalog(english);

export function suggestFormulas(source, caret, locale) {
  if (!source.startsWith("=") || caret < 2) return null;
  const { tokens, decimalComma } = scanFormula(source, locale);
  const index = tokens.findIndex((token) => token.groups.name &&
    token.index < caret && caret <= token.index + token[0].length);
  if (index < 0 || !argumentStart.has(tokens[index - 1]?.[0])) return null;

  const token = tokens[index];
  const next = tokens[index + 1];
  if (token[0].includes("$") || next?.[0] === "!" || next?.[0] === ":") return null;

  const start = token.index;
  const end = start + token[0].length;
  const prefix = source.slice(start, caret).toUpperCase();
  const folded = fold(prefix);
  const prefersEnglish = typeof locale === "string" && /^en(?:-|$)/i.test(locale);
  const matches = (prefersEnglish ? englishFirst : germanFirst)
    .filter((entry) => entry.folded.startsWith(folded))
    .sort((a, b) => Number(b.name === prefix) - Number(a.name === prefix))
    .slice(0, 7)
    .map(({ name }) => name);
  if (!matches.length) return null;

  const opening = next?.[0] === "(" ? next.index : null;
  return { start, end, opening, matches, prefixLength: folded.length, locale: decimalComma ? "de-DE" : locale };
}

export function completeFormula(suggestions, name) {
  const { start, end, opening } = suggestions;
  const existingOpening = opening !== null;
  return {
    start,
    end,
    text: name + (existingOpening ? "" : "("),
    caret: start + name.length + (existingOpening ? opening - end + 1 : 1),
  };
}

import { readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const localeModule = fileURLToPath(new URL("../src/formula-locale.js", import.meta.url));
const numberModule = fileURLToPath(new URL("../src/number-locale.js", import.meta.url));
const rangeExpansion = "const tokensUpdate=function(e)";
const loopCheck = 'return console.error("Self Reference detected"),"#ERROR";';
const formulaCellCasting = 'formulaResults[tokens[i]]=t)),""==(""+t).trim())';
const cellDisplay = 'parseValue=function(e,t,s,n){const o=this;"="==(""+s).substr(0,1)&&0!=o.parent.config.parseFormulas&&(s=executeFormula.call(o,s,e,t));const r=o.options.columns&&o.options.columns[e];';
const fillSelection = "o=s.getData(!0,!1),r=s.selectedContainer";
const fillValue = "let n=o[C][y];if(n&&!o[1]&&0!=s.parent.config.autoIncrement)";
const fillFormula = 'else if("="==(""+n).substr(0,1)){const e=n.match(/([A-Z]+[0-9]+)/g);';
const fillNumber = "else n==Number(n)&&(n=Number(n)+m);h.push";
const touchEditor = "libraryBase.jspreadsheet.tmpElement.children[0].tagName";

// Keep CE 5.0.4 formula ranges, fill references, number display and touch handling compatible.
export const localizedFormulas = {
  name: "localized-spreadsheet-formulas",
  setup(build) {
    let patched = false;
    build.onLoad({ filter: /[/\\]jspreadsheet-ce[/\\]dist[/\\]index\.js$/ }, async ({ path }) => {
      const vendor = await readFile(path, "utf8");
      const start = vendor.indexOf(rangeExpansion);
      const end = vendor.indexOf(loopCheck, start);
      if (start < 0 || end < 0 || start !== vendor.lastIndexOf(rangeExpansion)) {
        throw new Error("Review the formula integration before updating JSSpreadsheet.");
      }

      const prepare = [
        "const prepared=__liaPrepareFormula(expression,obj.parent.config.formulaLocale);",
        "expression=prepared.expression;",
        "const tokens=prepared.references;",
        "if(tokens.includes(parentId))",
      ].join("");
      const fillStart = vendor.indexOf(fillFormula);
      const fillEnd = vendor.indexOf(fillNumber, fillStart);
      if (fillStart < 0 || fillEnd < 0 || fillStart !== vendor.lastIndexOf(fillFormula) ||
          [fillSelection, fillValue].some((marker) => vendor.indexOf(marker) < 0 || vendor.indexOf(marker) !== vendor.lastIndexOf(marker))) {
        throw new Error("Review formula filling before updating JSSpreadsheet.");
      }
      if (vendor.indexOf(touchEditor) < 0 || vendor.indexOf(touchEditor) !== vendor.lastIndexOf(touchEditor)) {
        throw new Error("Review touch handling before updating JSSpreadsheet.");
      }
      if ([cellDisplay, formulaCellCasting].some((marker) => vendor.indexOf(marker) < 0 || vendor.indexOf(marker) !== vendor.lastIndexOf(marker))) {
        throw new Error("Review number localization before updating JSSpreadsheet.");
      }

      const compatible = (vendor.slice(0, start) + prepare + vendor.slice(end))
        .replace(formulaCellCasting, [
          'formulaResults[tokens[i]]=t)),',
          '0!=obj.parent.config.autoCasting&&(t=__liaParseDecimalComma(t,obj.options.columns[e[0]],obj.parent.config.liaDecimalComma||prepared.decimalComma)),',
          '""==(""+t).trim())',
        ].join(""))
        .replace(cellDisplay, [
          'parseValue=function(e,t,s,n){const o=this;',
          'const isExpression="="==(""+s).substr(0,1)&&0!=o.parent.config.parseFormulas;',
          'if(isExpression)s=__liaCleanFormulaResult(executeFormula.call(o,s,e,t));',
          'const r=o.options.columns&&o.options.columns[e];',
          'if(__liaUsesDecimalComma(o.parent.config.liaDecimalComma,r))return __liaFormatDecimalComma(s,!isExpression&&0!=o.parent.config.autoCasting);',
        ].join(""))
        .replace(touchEditor, "libraryBase.jspreadsheet.tmpElement.firstElementChild?.tagName")
        .replace(vendor.slice(fillStart, fillEnd), "")
        .replace(fillSelection, fillSelection + ",sourceColumns=s.getSelectedColumns(!0),sourceRows=s.getSelectedRows(!0)")
        .replace(fillValue, [
          "let n=o[C][y];",
          'if(n&&0!=s.parent.config.autoIncrement&&0!=s.parent.config.parseFormulas&&String(n).startsWith("="))',
          "{n=__liaShiftFormula(n,t-(sourceColumns[y]??r[0]+y),e-(sourceRows[C]??r[1]+C));}",
          "else if(n&&!o[1]&&0!=s.parent.config.autoIncrement)",
        ].join(""));
      patched = true;
      return {
        contents: [
          `var {prepareFormula: __liaPrepareFormula, shiftFormula: __liaShiftFormula} = require(${JSON.stringify(localeModule)});`,
          `var {usesDecimalComma: __liaUsesDecimalComma, formatDecimalComma: __liaFormatDecimalComma, parseDecimalComma: __liaParseDecimalComma, cleanFormulaResult: __liaCleanFormulaResult} = require(${JSON.stringify(numberModule)});`,
          compatible,
        ].join("\n"),
        loader: "js",
        resolveDir: dirname(path),
      };
    });
    build.onEnd(({ errors }) => {
      if (!patched && !errors.length) {
        return { errors: [{ text: "The JSSpreadsheet formula integration was not applied." }] };
      }
    });
  },
};

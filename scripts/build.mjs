import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { transformAsync } from "@babel/core";
import presetEnv from "@babel/preset-env";
import { build } from "esbuild";
import { localizedFormulas } from "./localized-formulas.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const check = process.argv.includes("--check");
const browserTargets = {
  chrome: "96",
  edge: "96",
  firefox: "95",
  safari: "15.2",
  ios: "15.2",
  opera: "81",
  samsung: "16",
};
const { outputFiles } = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ["src/index.js"],
  outfile: "dist/spreadsheet.js",
  bundle: true,
  plugins: [localizedFormulas],
  format: "iife",
  minify: true,
  write: false,
});

const javascript = outputFiles.find((file) => file.path.endsWith(".js")).text;
const { code } = await transformAsync(javascript, {
  babelrc: false,
  configFile: false,
  sourceType: "script",
  compact: true,
  minified: true,
  presets: [[presetEnv, { targets: browserTargets, bugfixes: true, modules: false }]],
});
if (/\(\?<([=!])/.test(code)) {
  throw new Error("The spreadsheet bundle uses regular expression lookbehind, which Safari 15 does not support.");
}

const css = outputFiles.find((file) => file.path.endsWith(".css")).text;
if (/@font-face\b|(?:@import\s+|url\(\s*)["']?(?:https?:)?\/\//i.test(css)) {
  throw new Error("The spreadsheet stylesheet contains an embedded font or a remote asset.");
}

const notices = [];
for (const name of ["jspreadsheet-ce", "jsuites", "lucide"]) {
  const license = await readFile(new URL(`node_modules/${name}/LICENSE`, root), "utf8");
  notices.push(`${name}\n\n${license.trim()}`);
}
const formula = await readFile(new URL("node_modules/@jspreadsheet/formula/dist/index.js", root), "utf8");
const formulaNotice = formula.match(/\/\*\*[\r\n]+ \* Jspreadsheet Extensions[\s\S]*?\*\//)?.[0];
if (!formulaNotice) throw new Error("Formula Basic license notice is missing.");
notices.push(`@jspreadsheet/formula\n\n${formulaNotice}\nhttps://github.com/jspreadsheet/formula-basic`);

notices.push((await readFile(new URL("src/locales/PHPSpreadsheet-LICENSE.txt", root), "utf8")).trim());

const files = outputFiles.map((file) => [
  basename(file.path), file.path.endsWith(".js") ? code + "\n" : file.text,
]);
files.push(["THIRD_PARTY_NOTICES.txt", notices.join("\n\n---\n\n").replaceAll("\r\n", "\n") + "\n"]);

if (!check) await mkdir(dist, { recursive: true });
for (const [name, contents] of files) {
  const path = new URL(name, dist);
  if (check) {
    const existing = await readFile(path, "utf8").catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return "";
    });
    if (existing.replaceAll("\r\n", "\n") !== contents) {
      console.error(`dist/${name} is missing or out of date. Run npm run build.`);
      process.exitCode = 1;
    }
  } else {
    await writeFile(path, contents, "utf8");
  }
}

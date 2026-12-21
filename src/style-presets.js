import jspreadsheet from "jspreadsheet-ce";

function applyPreset(workbook, declarations) {
  const worksheet = jspreadsheet.current;
  if (worksheet?.parent !== workbook || worksheet.options.editable === false) return;

  const changes = {};
  for (const address of worksheet.getSelected(true) ?? []) {
    const cell = worksheet.getCell(address);
    if (!cell || cell.classList.contains("readonly")) continue;

    const updates = declarations.filter(([property, value]) => cell.style.getPropertyValue(property) !== value);
    if (updates.length) changes[address] = updates;
  }
  if (Object.keys(changes).length) worksheet.setStyle(changes);
}

export function createStylePresetsPlugin(presets) {
  const german = /^de(?:-|$)/i.test(document.documentElement.lang);
  const label = german ? "Zellstil" : "Cell style";
  if (presets === undefined) {
    presets = {
      [german ? "Überschrift" : "Heading"]: "background-color: var(--lia-spreadsheet-header); font-weight: bold; text-align: left",
      [german ? "Eingabe" : "Input"]: "background-color: var(--lia-spreadsheet-surface); font-style: italic",
      [german ? "Ergebnis" : "Result"]: "background-color: var(--lia-spreadsheet-selection); font-weight: bold",
    };
  }
  if (!presets) return;

  const parser = document.createElement("span").style;
  const styles = new Map();
  for (const [name, css] of Object.entries(presets)) {
    if (typeof css !== "string") continue;
    parser.cssText = css;
    const declarations = Array.from(parser, (property) => [property, parser.getPropertyValue(property)]);
    if (name.trim() && declarations.length) styles.set(name, declarations);
  }
  if (!styles.size) return;

  return (workbook) => ({
    toolbar(toolbar) {
      const picker = {
        render(item) {
          const select = document.createElement("select");
          select.className = "lia-spreadsheet-style-preset";
          select.setAttribute("aria-label", label);
          select.add(new Option(label, "", true, true));
          select.options[0].disabled = true;
          for (const name of styles.keys()) select.add(new Option(name, name));

          // Let the browser operate the picker without clearing the selected cells.
          select.addEventListener("mousedown", (event) => event.stopPropagation());
          select.addEventListener("keydown", (event) => event.stopPropagation());
          select.addEventListener("change", () => {
            const declarations = styles.get(select.value);
            select.value = "";
            if (declarations) applyPreset(workbook, declarations);
          });

          item.removeAttribute("role");
          item.replaceChildren(select);
        },
      };
      return { ...toolbar, items: [...(toolbar.items ?? []), picker] };
    },
  });
}

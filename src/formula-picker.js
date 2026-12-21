import jspreadsheet from "jspreadsheet-ce";
import { FormulaHelp } from "./formula-help.js";
import { guardTouchGesture } from "./touch.js";

const referenceTokens = /"(?:[^"]|"")*(?:"|$)|'(?:[^']|'')*(?:'|$)|(^|[^\w.$!])(\$?[A-Z]+\$?[1-9]\d*)(?::(\$?[A-Z]+\$?[1-9]\d*))?(?![\w.$!]|\s*\()/gi;
function* formulaReferences(source) {
  for (const token of source.matchAll(referenceTokens)) {
    const [match, leading, first, last] = token;
    const prefix = leading?.length ?? 0;
    yield { text: match.slice(prefix), start: token.index + prefix, first, last };
  }
}

const formulaColor = (index) => "var(--lia-formula-color-" + (index % 6) + ")";

export class FormulaPicker {
  constructor(grid) {
    this.grid = grid;
    this.marked = [];
    grid.addEventListener("keydown", (event) => this.beginFormula(event));
    grid.addEventListener("pointerdown", (event) => this.startPick(event), true);
    grid.addEventListener("pointermove", (event) => this.movePick(event));
    grid.addEventListener("lostpointercapture", () => { this.drag = null; });
    // Keep synthesized mouse events and slide gestures from interrupting a reference pick.
    guardTouchGesture(grid, () => this.drag?.pointerType === "touch");
    grid.addEventListener("scroll", (event) => {
      if (event.target === this.input || event.target.classList?.contains("jss_content")) {
        this.render();
      }
    }, true);
  }

  supportsFormula(worksheet, column) {
    const type = worksheet.options.columns[column]?.type;
    return (!type || type === "text" || type === "numeric") && worksheet.parent.config.parseFormulas !== false;
  }

  beginFormula(event) {
    if (event.key !== "=" || event.ctrlKey || event.metaKey || event.isComposing || event.target !== this.grid) return;

    const worksheet = jspreadsheet.current;
    if (worksheet?.parent.element !== this.grid || worksheet.edition || worksheet.options.editable === false) return;

    const selection = worksheet.getSelection();
    if (!selection || !this.supportsFormula(worksheet, selection[0])) return;

    const cell = worksheet.getCellFromCoords(selection[0], selection[1]);
    if (!cell || cell.classList.contains("readonly")) return;

    worksheet.openEditor(cell, true);
    if (this.cell !== cell) return;

    event.preventDefault();
    this.input.value = "=";
    this.input.setSelectionRange(1, 1);
    this.input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  attach(worksheet, cell, column) {
    const input = cell.firstElementChild;
    if (!input?.matches("input, textarea") || this.input === input) return;
    if (!this.supportsFormula(worksheet, column)) return;

    this.detach();
    this.input = input;
    this.locale = worksheet.parent.config.formulaLocale;
    this.cell = cell;
    this.table = cell.closest(".jss_worksheet");
    this.observer = new MutationObserver(() => {
      if (input.parentElement !== cell) this.detach();
    });
    this.observer.observe(cell, { childList: true });
    input.addEventListener("input", () => {
      this.picked = null;
      this.render();
    });
    queueMicrotask(() => this.render());
  }

  detach() {
    this.clearPreview();
    this.observer?.disconnect();
    this.input = null;
    this.cell = null;
    this.table = null;
    this.mask = null;
    this.drag = null;
    this.picked = null;
  }

  clearReferences() {
    for (const cell of this.marked) {
      cell.classList.remove("lia-formula-reference");
      cell.style.removeProperty("--lia-formula-reference-color");
      cell.style.removeProperty("--lia-formula-reference-edges");
    }
    this.marked = [];
  }

  clearPreview() {
    this.help?.dispose();
    this.help = null;
    this.clearReferences();
    this.mirror?.remove();
    this.mirror = null;
    this.cell?.classList.remove("lia-formula-editing");
    this.input?.classList.remove("lia-formula-input");

    if (this.mask) {
      const { attribute, options } = this.mask;
      if (attribute !== null) this.input.setAttribute("data-mask", attribute);
      this.input.mask = options;
      this.mask = null;
    }
  }

  editRange() {
    const { selectionStart, selectionEnd, value } = this.input;
    const start = Math.max(1, selectionStart);
    const end = Math.max(start, selectionEnd);
    if (start !== end) return { start, end };
    if (this.picked?.end === start) return this.picked;

    for (const token of formulaReferences(value)) {
      const tokenEnd = token.start + token.text.length;
      if (token.start < start && start <= tokenEnd) {
        return token.first ? { start: token.start, end: tokenEnd } : null;
      }
    }

    return /[=+\-*/^&<>,:;(]\s*$/.test(value.slice(0, start)) ? { start, end } : null;
  }

  referenceCell(target) {
    const cell = target?.closest("td[data-x][data-y]");
    return cell?.closest(".jss_worksheet") === this.table ? cell : null;
  }

  startPick(event) {
    if (event.button !== 0 || !this.input?.value.startsWith("=")) return;

    const cell = this.referenceCell(event.target);
    if (!cell || cell === this.cell) return;

    const range = this.editRange();
    if (!range) return;

    event.preventDefault();
    event.stopPropagation();
    this.grid.setPointerCapture(event.pointerId);
    this.drag = { pointerId: event.pointerId, pointerType: event.pointerType, anchor: cell, target: cell, range };
    this.writeReference(cell);
  }

  movePick(event) {
    if (this.drag?.pointerId !== event.pointerId) return;

    const cell = this.referenceCell(document.elementFromPoint(event.clientX, event.clientY));
    if (!cell || cell === this.drag.target) return;

    this.drag.target = cell;
    this.writeReference(cell);
  }

  writeReference(target) {
    const { anchor, range } = this.drag;
    const x1 = Math.min(Number(anchor.dataset.x), Number(target.dataset.x));
    const y1 = Math.min(Number(anchor.dataset.y), Number(target.dataset.y));
    const x2 = Math.max(Number(anchor.dataset.x), Number(target.dataset.x));
    const y2 = Math.max(Number(anchor.dataset.y), Number(target.dataset.y));
    const getName = jspreadsheet.helpers.getCellNameFromCoords;
    const first = getName(x1, y1);
    const reference = x1 === x2 && y1 === y2 ? first : first + ":" + getName(x2, y2);

    this.input.setRangeText(reference, range.start, range.end, "end");
    range.end = range.start + reference.length;
    this.picked = range;
    this.render();
  }

  createMirror() {
    const { input, cell } = this;
    const computed = getComputedStyle(input);
    const mirror = document.createElement("span");
    mirror.className = "lia-formula-mirror";
    mirror.setAttribute("aria-hidden", "true");
    mirror.toggleAttribute("data-multiline", input.tagName === "TEXTAREA");
    for (const property of ["font", "letterSpacing", "textAlign", "padding", "width", "height"]) {
      mirror.style[property] = computed[property];
    }
    cell.classList.add("lia-formula-editing");
    input.classList.add("lia-formula-input");
    cell.append(mirror);
    return mirror;
  }

  render() {
    if (!this.input?.value.startsWith("=")) {
      this.clearPreview();
      return;
    }

    const { input } = this;
    if (!this.mask && (input.hasAttribute("data-mask") || input.mask)) {
      this.mask = { attribute: input.getAttribute("data-mask"), options: input.mask };
      input.removeAttribute("data-mask");
      input.mask = null;
    }

    this.help ??= new FormulaHelp(input);
    this.help.update(this.locale);
    this.mirror ??= this.createMirror();
    const colors = new Map();
    const pieces = document.createDocumentFragment();
    let offset = 0;
    for (const token of formulaReferences(input.value)) {
      if (!token.first) continue;
      pieces.append(input.value.slice(offset, token.start));
      const first = token.first.replaceAll("$", "").toUpperCase();
      const last = token.last?.replaceAll("$", "").toUpperCase() ?? first;
      const key = first + ":" + last;
      if (!colors.has(key)) {
        const [x1, y1, x2, y2] = jspreadsheet.helpers.getCoordsFromRange(key);
        colors.set(key, {
          left: Math.min(x1, x2), top: Math.min(y1, y2),
          right: Math.max(x1, x2), bottom: Math.max(y1, y2),
          color: formulaColor(colors.size),
        });
      }
      const span = document.createElement("span");
      span.style.color = colors.get(key).color;
      span.textContent = token.text;
      pieces.append(span);
      offset = token.start + token.text.length;
    }
    pieces.append(input.value.slice(offset));
    this.mirror.replaceChildren(pieces);
    this.mirror.scrollLeft = input.scrollLeft;
    this.mirror.scrollTop = input.scrollTop;
    this.paintReferences([...colors.values()]);
  }

  paintReferences(ranges) {
    this.clearReferences();
    if (!ranges.length) return;

    for (const cell of this.table.querySelectorAll(":scope > tbody > tr > td[data-x][data-y]")) {
      const x = Number(cell.dataset.x);
      const y = Number(cell.dataset.y);
      const edges = [];
      let color;
      for (const range of ranges) {
        if (x < range.left || x > range.right || y < range.top || y > range.bottom) continue;
        color = range.color;
        if (x === range.left) edges.push("inset 2px 0 " + color);
        if (x === range.right) edges.push("inset -2px 0 " + color);
        if (y === range.top) edges.push("inset 0 2px " + color);
        if (y === range.bottom) edges.push("inset 0 -2px " + color);
      }
      if (!color) continue;

      cell.classList.add("lia-formula-reference");
      cell.style.setProperty("--lia-formula-reference-color", color);
      cell.style.setProperty("--lia-formula-reference-edges", edges.join(", "));
      this.marked.push(cell);
    }
  }
}

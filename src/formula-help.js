import { englishFormulaName, scanFormula } from "./formula-locale.js";
import { formulaSignatures } from "./formula-signatures.js";
import { completeFormula, suggestFormulas } from "./formula-suggestions.js";

const closing = { ")": "(", "]": "[", "}": "{" };
let nextTooltipId = 0;

export function getFormulaHint(source, caret, locale) {
  if (source[0] !== "=" || caret < 2) return null;

  const { tokens, decimalComma } = scanFormula(source, locale);
  const stack = [];
  let preview;
  for (const [index, token] of tokens.entries()) {
    if (token.index >= caret) break;
    const [value] = token;
    const name = token.groups.name?.toUpperCase();
    const end = token.index + value.length;
    const next = tokens[index + 1]?.[0];
    const hasSignature = name && Object.prototype.hasOwnProperty.call(formulaSignatures, englishFormulaName(name));
    if (hasSignature && (next === "(" || end === caret && tokens.length === index + 1 && !/\d$/.test(name))) {
      preview = {
        name,
        germanSeparators: next === "(" ? decimalComma : scanFormula(source + "(", locale).decimalComma,
      };
    } else {
      preview = undefined;
    }

    if (value === "(") {
      stack.push({ type: value, name: tokens[index - 1]?.groups.name?.toUpperCase(), argument: 0 });
    } else if (value === "[" || value === "{") {
      stack.push({ type: value });
    } else if (Object.prototype.hasOwnProperty.call(closing, value)) {
      if (stack[stack.length - 1]?.type === closing[value]) stack.pop();
    } else {
      const current = stack[stack.length - 1];
      const commaInNumber = token.groups.number?.indexOf(",") ?? -1;
      if (current?.name && (value === ";" || !decimalComma && (
        value === "," || commaInNumber >= 0 && token.index + commaInNumber < caret
      ))) {
        current.argument += 1;
      }
    }
  }

  const context = preview ?? stack.reverse().find((frame) => frame.name);
  if (!context) return null;
  const { name, argument = 0, germanSeparators = decimalComma } = context;
  const canonical = englishFormulaName(name);
  const germanLabels = germanSeparators || name !== canonical;
  const separator = germanSeparators ? ";" : ",";
  const argumentLabel = "Argument " + (argument + 1);
  if (!Object.prototype.hasOwnProperty.call(formulaSignatures, canonical)) {
    return { name, separator, labels: [argumentLabel], selected: 0 };
  }

  const signature = formulaSignatures[canonical];
  const labels = signature[germanLabels ? 1 : 0];
  const repeat = signature[2] ?? 0;
  const selected = argument < labels.length ? argument : repeat
    ? labels.length - repeat + (argument - labels.length) % repeat
    : -1;
  return { name, separator, labels, selected, repeat, position: argument >= labels.length && labels.length ? argumentLabel : "" };
}

export class FormulaHelp {
  constructor(input) {
    this.input = input;
    this.events = new AbortController();
    const { signal } = this.events;
    this.tooltip = document.createElement("div");
    this.tooltip.className = "lia-formula-help";
    this.tooltip.id = "lia-formula-help-" + (++nextTooltipId);
    this.tooltip.hidden = true;
    this.tooltip.setAttribute("role", "tooltip");
    this.tooltip.setAttribute("aria-live", "polite");
    input.closest(".lia-spreadsheet").append(this.tooltip);
    // Keep the theme from the workbook while displaying above the grid's overflow.
    if (typeof this.tooltip.showPopover === "function") this.tooltip.popover = "manual";

    this.accessibility = new Map(["role", "aria-autocomplete", "aria-expanded", "aria-controls", "aria-activedescendant"]
      .map((name) => [name, input.getAttribute(name)]));
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.addEventListener("keydown", (event) => this.handleKey(event), { signal });

    // Keep the cell editor focused while a suggestion is clicked.
    this.tooltip.addEventListener("pointerdown", (event) => event.stopPropagation(), { signal });
    this.tooltip.addEventListener("mousedown", (event) => {
      if (event.target.closest("[role=option]")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, { signal });
    this.tooltip.addEventListener("click", (event) => {
      const option = event.target.closest("[role=option]");
      if (!option) return;
      event.stopPropagation();
      this.accept(Array.prototype.indexOf.call(this.tooltip.children, option));
    }, { signal });

    const update = () => this.update();
    for (const event of ["selectionchange", "keyup", "click", "select"]) {
      input.addEventListener(event, update, { signal });
    }
    const position = () => this.position();
    window.addEventListener("resize", position, { signal });
    window.addEventListener("scroll", position, { signal, capture: true });
  }

  update(locale = this.locale) {
    this.locale = locale;
    const { value, selectionStart, selectionEnd, selectionDirection } = this.input;
    if (selectionStart === null || !this.input.isConnected) return;
    const caret = selectionDirection === "backward" ? selectionStart : selectionEnd;
    const location = JSON.stringify([value, caret]);
    if (this.dismissed !== location) this.dismissed = null;
    const suggestions = selectionStart === selectionEnd && !this.dismissed
      ? suggestFormulas(value, caret, locale)
      : null;
    const hint = suggestions ? null : getFormulaHint(value, caret, locale);
    const key = JSON.stringify(suggestions ?? hint);
    if (this.key !== key) {
      this.key = key;
      this.suggestions = suggestions;
      this.tooltip.classList.toggle("lia-formula-suggestions", Boolean(suggestions));
      this.tooltip.setAttribute("role", suggestions ? "listbox" : "tooltip");
      this.input.setAttribute("aria-expanded", String(Boolean(suggestions)));
      this.input.removeAttribute("aria-activedescendant");

      if (suggestions) {
        this.tooltip.removeAttribute("aria-live");
        this.tooltip.setAttribute("aria-label", /^en(?:-|$)/i.test(locale ?? "") ? "Formula suggestions" : "Formelvorschl?ge");
        this.input.setAttribute("aria-controls", this.tooltip.id);
        this.drawSuggestions(suggestions);
      } else {
        this.tooltip.setAttribute("aria-live", "polite");
        this.tooltip.removeAttribute("aria-label");
        this.input.removeAttribute("aria-controls");
        if (hint) this.draw(hint);
      }
      this.describe(Boolean(hint));
      if (suggestions || hint) this.show();
      else this.hide();
    }
    this.position();
  }

  drawSuggestions({ matches, prefixLength, locale }) {
    this.selected = -1;
    this.tooltip.scrollTop = 0;
    const options = matches.map((name, index) => {
      const row = document.createElement("div");
      row.id = this.tooltip.id + "-" + index;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", "false");

      const title = document.createElement("span");
      const prefix = document.createElement("b");
      prefix.textContent = name.slice(0, prefixLength);
      title.append(prefix, name.slice(prefixLength));

      const args = document.createElement("span");
      const { labels, separator, repeat } = getFormulaHint("=" + name + "(", name.length + 2, locale);
      args.textContent = "(" + labels.join(separator + " ") + (repeat ? separator + " \u2026" : "") + ")";
      row.append(title, args);

      if (index === 0) {
        const shortcut = document.createElement("kbd");
        shortcut.textContent = "Tab";
        shortcut.setAttribute("aria-hidden", "true");
        row.append(shortcut);
      }
      return row;
    });
    this.tooltip.replaceChildren(...options);
  }

  handleKey(event) {
    if (!this.suggestions || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { key } = event;
    if (key === "ArrowDown" || key === "ArrowUp") {
      const count = this.suggestions.matches.length;
      const next = key === "ArrowDown" ? (this.selected + 1) % count : (this.selected > 0 ? this.selected - 1 : count - 1);
      this.select(next);
    } else if (key === "Tab" || key === "Enter" && this.selected >= 0) {
      this.accept(Math.max(0, this.selected));
    } else if (key === "Escape") {
      this.dismissed = JSON.stringify([this.input.value, this.input.selectionStart]);
      this.update();
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  select(index) {
    this.tooltip.children[this.selected]?.setAttribute("aria-selected", "false");
    this.selected = index;
    const option = this.tooltip.children[index];
    option.setAttribute("aria-selected", "true");
    option.append(this.tooltip.querySelector("kbd"));
    this.input.setAttribute("aria-activedescendant", option.id);

    const list = this.tooltip;
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }

  accept(index) {
    const name = this.suggestions?.matches[index];
    if (!name) return;
    const { start, end, text, caret } = completeFormula(this.suggestions, name);
    this.input.setRangeText(text, start, end);
    this.input.setSelectionRange(caret, caret);
    this.input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  draw({ name, separator, labels, selected, repeat, position }) {
    const pieces = document.createDocumentFragment();
    pieces.append(name + "(");
    for (const [index, label] of labels.entries()) {
      if (index) pieces.append(separator + " ");
      if (index === selected) {
        const current = document.createElement("strong");
        current.textContent = label;
        current.setAttribute("aria-current", "true");
        pieces.append(current);
      } else {
        pieces.append(label);
      }
    }
    if (repeat) pieces.append(separator + " \u2026");
    pieces.append(")");
    if (position) {
      const label = document.createElement("span");
      label.textContent = position;
      pieces.append(label);
    }
    this.tooltip.replaceChildren(pieces);
  }

  show() {
    this.tooltip.hidden = false;
    if (this.tooltip.popover && !this.tooltip.matches(":popover-open")) this.tooltip.showPopover();
  }

  hide() {
    if (this.tooltip.popover && this.tooltip.matches(":popover-open")) this.tooltip.hidePopover();
    this.tooltip.hidden = true;
  }

  describe(visible) {
    const id = this.tooltip.id;
    const descriptions = this.input.getAttribute("aria-describedby")?.split(/\s+/)
      .filter((description) => description && description !== id) ?? [];
    if (visible) descriptions.push(id);
    if (descriptions.length) this.input.setAttribute("aria-describedby", descriptions.join(" "));
    else this.input.removeAttribute("aria-describedby");
  }

  position() {
    if (this.tooltip.hidden || !this.input.isConnected) return;
    const input = this.input.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = this.tooltip;
    const viewport = document.documentElement;
    const gap = 6;
    const edge = 8;
    const x = Math.max(edge, Math.min(input.left, viewport.clientWidth - width - edge));
    const below = input.bottom + gap;
    const above = input.top - height - gap;
    const y = below + height > viewport.clientHeight - edge && above >= edge ? above : below;
    this.tooltip.style.left = x + "px";
    this.tooltip.style.top = y + "px";
  }

  dispose() {
    this.events.abort();
    this.describe(false);
    for (const [name, value] of this.accessibility) {
      if (value === null) this.input.removeAttribute(name);
      else this.input.setAttribute(name, value);
    }
    this.hide();
    this.tooltip.remove();
  }
}

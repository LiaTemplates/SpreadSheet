import {
  AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart,
  Bold, Download, Grid2x2, Grid2x2X, Image, Italic, List, ListIndentDecrease,
  ListIndentIncrease, ListOrdered, Maximize, Minimize, PaintBucket, Palette,
  PanelBottom, PanelLeft, PanelRight, PanelTop, Redo2, Save, Square,
  SquareSplitHorizontal, SquareSplitVertical, Table2, TextAlignCenter,
  TextAlignEnd, TextAlignJustify, TextAlignStart, Type, Underline, Undo2, X,
  createElement,
} from "lucide";

const icons = {
  undo: Undo2,
  redo: Redo2,
  save: Save,
  download: Download,
  fullscreen: Maximize,
  fullscreen_exit: Minimize,
  format_bold: Bold,
  format_italic: Italic,
  format_underline: Underline,
  format_size: Type,
  format_align_left: TextAlignStart,
  format_align_center: TextAlignCenter,
  format_align_right: TextAlignEnd,
  format_align_justify: TextAlignJustify,
  format_color_text: Type,
  format_color_fill: PaintBucket,
  format_indent_decrease: ListIndentDecrease,
  format_indent_increase: ListIndentIncrease,
  format_list_bulleted: List,
  format_list_numbered: ListOrdered,
  vertical_align_top: AlignVerticalJustifyStart,
  vertical_align_center: AlignVerticalJustifyCenter,
  vertical_align_bottom: AlignVerticalJustifyEnd,
  border_all: Grid2x2,
  border_outer: Square,
  border_inner: Grid2x2,
  border_horizontal: SquareSplitHorizontal,
  border_vertical: SquareSplitVertical,
  border_left: PanelLeft,
  border_top: PanelTop,
  border_right: PanelRight,
  border_bottom: PanelBottom,
  border_clear: Grid2x2X,
  color_lens: Palette,
  table_view: Table2,
  web: Table2,
  photo: Image,
  close: X,
};

const iconSelector = ".material-icons, .material-symbols-outlined";

function renderIcon(element) {
  const name = element.textContent.trim();
  if (!Object.prototype.hasOwnProperty.call(icons, name)) return;

  const button = element.closest('[role="button"]');
  if (button && !button.hasAttribute("aria-label") && !button.hasAttribute("title")) {
    button.setAttribute("aria-label", name.replaceAll("_", " "));
  }
  element.dataset.spreadsheetIcon = name;
  element.replaceChildren(createElement(icons[name], { "aria-hidden": "true", focusable: "false" }));
}

export function observeIcons(grid) {
  grid.querySelectorAll(iconSelector).forEach(renderIcon);

  const observer = new MutationObserver((mutations) => {
    for (const { target, addedNodes } of mutations) {
      if (target.matches?.(iconSelector)) renderIcon(target);
      for (const node of addedNodes) {
        if (node.matches?.(iconSelector)) renderIcon(node);
        node.querySelectorAll?.(iconSelector).forEach(renderIcon);
      }
    }
  });
  observer.observe(grid, { childList: true, subtree: true });
  return observer;
}

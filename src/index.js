import jspreadsheet from "jspreadsheet-ce";
import jSuites from "jsuites";
import { FormulaPicker } from "./formula-picker.js";
import { enableTouchFill } from "./touch.js";
import { markExerciseCells, matchesCellAnswers, prepareCellExercise } from "./cell-quiz.js";
import { containsSequence, prepareSequence } from "./sequence-quiz.js";
import { createStylePresetsPlugin } from "./style-presets.js";
import { observeIcons } from "./icons.js";
import { createWorkbookPersistence } from "./workbook-persistence.js";
import { isGermanLocale } from "./number-locale.js";
import "jsuites/dist/jsuites.css";
import "jspreadsheet-ce/dist/jspreadsheet.css";
import "./spreadsheet.css";

window.jspreadsheet ??= jspreadsheet;
window.jSuites ??= jSuites;

const quizValueChanges = new Set([
  "onafterchanges", "onundo", "onredo", "onsort",
  "oninsertrow", "ondeleterow", "onmoverow", "oninsertcolumn", "ondeletecolumn", "onmovecolumn",
  "onmerge", "oncreateworksheet", "ondeleteworksheet",
]);

function readQuizValue(worksheet, x, y, value = worksheet.getValueFromCoords(x, y)) {
  if (worksheet.parent.config.parseFormulas !== false && typeof value === "string" && value.startsWith("=")) {
    return worksheet.getCellFromCoords(x, y)?.textContent;
  }
  return value;
}

function cellContextMenu(worksheet, x, _y, _event, items, type) {
  const { options } = worksheet;
  if (type !== "cell" || options.editable == 0) return items;

  const column = Number(x);
  const columns = [];
  // Match the native column-header menu's permissions and worksheet actions.
  if (options.allowInsertColumn != 0) {
    columns.push(
      {
        title: jSuites.translate("Insert a new column before"),
        onclick: () => worksheet.insertColumn(1, column, true),
      },
      {
        title: jSuites.translate("Insert a new column after"),
        onclick: () => worksheet.insertColumn(1, column, false),
      },
    );
  }
  if (options.allowDeleteColumn != 0) {
    const selection = worksheet.getSelectedColumns();
    const count = selection.length || 1;
    columns.push({
      title: jSuites.translate("Delete selected columns"),
      disabled: count >= options.columns.length,
      onclick: () => worksheet.deleteColumn(Number(selection[0] ?? column), count),
    });
  }

  if (!columns.length) return items;
  if (items.length && items[0].type !== "line") columns.push({ type: "line" });
  return [...columns, ...items];
}

function createCourse(course) {
  const instances = new Map();
  const elementName = "lia-spreadsheet-grid";

  class SpreadsheetGrid extends HTMLElement {
    constructor() {
      super();
      enableTouchFill(this);
      this.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === "Tab") this.confirmEditor(event);
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

        if (event.target === this || event.target.matches('input[type="checkbox"]')) {
          // LiaScript reads defaultPrevented on the body; JSSpreadsheet listens on the document.
          event.preventDefault();
        }
      });
    }

    confirmEditor(event) {
      if (event.altKey || event.isComposing) return;

      const worksheet = jspreadsheet.current;
      const cell = worksheet?.edition?.[0];
      if (worksheet?.parent.element !== this || !cell?.contains(event.target)) return;

      this.editorConfirmation = { event, cell };
      // JSSpreadsheet already saves and moves the selection on Tab.
      if (event.key === "Tab") return;

      const input = cell.firstElementChild;
      const type = worksheet.options.columns[worksheet.edition[2]]?.type;
      if (event.target !== input || !input.matches("input, textarea") ||
          typeof type === "object" || type === "calendar" || type === "color") return;

      // Native text editors depend on blur to save. Keep JSSpreadsheet's Enter navigation.
      if (input === this.formulaPicker.input && input.value.startsWith("=")) {
        event.preventDefault();
        event.stopPropagation();
      }
      worksheet.closeEditor(cell, true);
    }

    restoreFocusAfterEdit(worksheet, cell) {
      const confirmation = this.editorConfirmation;
      this.editorConfirmation = null;
      // Restore focus only while the key that confirmed the edit is being handled.
      if (confirmation?.cell === cell && confirmation.event.eventPhase !== Event.NONE &&
          this.isConnected && jspreadsheet.current === worksheet) {
        this.focus({ preventScroll: true });
      }
    }

    connectedCallback() {
      this.iconObserver = observeIcons(this);
      this.startWorkbook();
    }

    startWorkbook() {
      if (!this.isConnected || !this.initializeWorkbook) return;
      const initialize = this.initializeWorkbook;
      this.initializeWorkbook = undefined;
      initialize();
    }

    clearQuizFeedback() {
      this.quizFeedbackCells?.forEach((cell) => cell.removeAttribute("data-lia-quiz-result"));
      this.quizFeedbackCells?.clear();
    }

    disconnectedCallback() {
      this.clearQuizFeedback();
      this.iconObserver.disconnect();
      this.releaseWorksheet();
      this.formulaPicker?.detach();
    }

    releaseWorksheet() {
      const worksheet = jspreadsheet.current;
      if (worksheet?.parent.element !== this) return;

      // A focused editor may be removed from the DOM without receiving a blur event.
      try {
        if (worksheet.edition) {
          worksheet.closeEditor(worksheet.edition[0], true);
        }
        worksheet.resetSelection();
      } finally {
        if (jspreadsheet.current === worksheet) jspreadsheet.current = null;
      }
    }
  }

  if (!customElements.get(elementName)) customElements.define(elementName, SpreadsheetGrid);

  return {
    course,

    mount(id, createOptions) {
      const mountPoint = document.getElementById(id + "_mount");
      if (!mountPoint) return;

      let grid = instances.get(id);
      if (grid) {
        if (grid.parentElement !== mountPoint) {
          mountPoint.append(grid);
          if (grid.persistence) mountPoint.append(grid.persistence.status);
        }
        return;
      }

      const { stylePresets, localPersistence, sequence, ...options } = createOptions();
      options.worksheets = (options.worksheets ?? [{ minDimensions: [5, 5] }]).map(prepareCellExercise);
      const quizExercises = options.worksheets.map((sheet) => sheet.liaCellExercise)
        .filter((exercise) => exercise?.required.length);
      const quizSequence = sequence == null ? undefined : prepareSequence(sequence);
      if (sequence === null && !quizExercises.length) {
        throw new Error('A spreadsheet quiz needs a "sequence" or worksheet "answers".');
      }
      if (options.toolbar !== false && (options.toolbar === true || stylePresets)) {
        const stylePresetsPlugin = createStylePresetsPlugin(stylePresets);
        if (stylePresetsPlugin) {
          options.toolbar ??= true;
          options.plugins = { ...options.plugins, liaStylePresets: stylePresetsPlugin };
        }
      }
      grid = document.createElement(elementName);
      grid.id = id;
      grid.className = "lia-spreadsheet";
      grid.tabIndex = -1;
      grid.formulaPicker = new FormulaPicker(grid);
      grid.quizSequence = quizSequence;
      grid.quizExercises = quizExercises;
      const storage = localPersistence === false ? undefined : createWorkbookPersistence(course, id, options);
      grid.persistence = storage;
      instances.set(id, grid);
      mountPoint.append(grid);
      if (storage) mountPoint.append(storage.status);

      const onCreateEditor = options.oncreateeditor;
      const onEditionEnd = options.oneditionend;
      const onEvent = options.onevent;
      const initialize = () => jspreadsheet(grid, {
        contextMenu: cellContextMenu,
        ...options,
        liaDecimalComma: isGermanLocale(document.documentElement.lang) || isGermanLocale(options.formulaLocale),
        onevent(...args) {
          if (args[0] === "onload") args[1].worksheets.forEach(markExerciseCells);
          if (quizValueChanges.has(args[0])) grid.clearQuizFeedback();
          storage?.onEvent(args[0], args[1]);
          if (typeof onEvent === "function") return onEvent.apply(this, args);
        },
        oncreateeditor(...args) {
          const result = typeof onCreateEditor === "function" ? onCreateEditor.apply(this, args) : undefined;
          grid.formulaPicker.attach(args[0], args[1], args[2]);
          return result;
        },
        oneditionend(worksheet, cell, ...args) {
          grid.restoreFocusAfterEdit(worksheet, cell);
          if (typeof onEditionEnd === "function") return onEditionEnd.call(this, worksheet, cell, ...args);
        },
      });

      if (!storage) {
        initialize();
      } else {
        storage.restore().then(() => {
          if (instances.get(id) !== grid) return;
          grid.initializeWorkbook = initialize;
          grid.startWorkbook();
        });
      }
    },

    checkQuiz(id, quiz) {
      const grid = instances.get(id);
      if (!grid?.isConnected || !grid.spreadsheet || (!grid.quizSequence && !grid.quizExercises.length)) return false;

      const activeWorksheet = jspreadsheet.current;
      if (activeWorksheet?.parent.element === grid && activeWorksheet.edition) {
        activeWorksheet.closeEditor(activeWorksheet.edition[0], true);
      }
      grid.clearQuizFeedback();
      const option = quiz?.getAttribute("data-show-partial-solution")?.trim().toLowerCase();
      const showPartial = ["", "true", "on", "1"].includes(option);
      const { worksheets } = grid.spreadsheet;
      let cellsCorrect = true;
      for (const exercise of grid.quizExercises) {
        const worksheet = worksheets.find((sheet) => sheet.options.liaCellExercise === exercise);
        const reportCell = showPartial ? (x, y, correct) => {
          const value = worksheet.getValueFromCoords(x, y);
          if (value == null || typeof value === "string" && !value.trim()) return;
          const cell = worksheet.getCellFromCoords(x, y);
          if (!cell || cell.classList.contains("readonly") || cell.dataset.liaQuizResult === "incorrect") return;
          cell.dataset.liaQuizResult = correct ? "correct" : "incorrect";
          (grid.quizFeedbackCells ??= new Set()).add(cell);
        } : undefined;
        const correct = worksheet && matchesCellAnswers(exercise, (x, y) => readQuizValue(worksheet, x, y), reportCell);
        if (!correct && !showPartial) return false;
        cellsCorrect &&= Boolean(correct);
      }
      return cellsCorrect && (!grid.quizSequence || worksheets.some((worksheet) => {
        const rows = worksheet.getData().map((row, y) => row.map((value, x) => readQuizValue(worksheet, x, y, value)));
        return containsSequence(rows, grid.quizSequence);
      }));
    },

    reset() {
      for (const grid of instances.values()) {
        grid.releaseWorksheet();
        grid.persistence?.disconnect();
        if (jspreadsheet.spreadsheet.includes(grid.spreadsheet)) {
          jspreadsheet.destroy(grid);
        }
      }
      instances.clear();
    },
  };
}

window.LiaSpreadsheet?.reset?.();
let activeCourse;

window.LiaSpreadsheet = {
  mount(id, createOptions) {
    const course = location.pathname + location.search;
    if (activeCourse?.course !== course) {
      activeCourse?.reset();
      activeCourse = createCourse(course);
    }
    activeCourse.mount(id, createOptions);
  },

  checkQuiz(id) {
    const quiz = window.event?.target?.closest?.(".lia-quiz-generic");
    return activeCourse?.checkQuiz(id, quiz) ?? false;
  },
  checkSequence(id) {
    return activeCourse?.checkQuiz(id) ?? false;
  },
  reset() {
    activeCourse?.reset();
    activeCourse = undefined;
  },
};

window.dispatchEvent(new Event("lia-spreadsheet-ready"));

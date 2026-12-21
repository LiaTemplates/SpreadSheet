const changes = new Set([
  "onafterchanges", "onchangestyle", "onundo", "onredo", "onsort",
  "oninsertrow", "ondeleterow", "onmoverow", "onresizerow",
  "oninsertcolumn", "ondeletecolumn", "onmovecolumn", "onresizecolumn",
  "onchangeheader", "onmerge", "oncreateworksheet", "ondeleteworksheet",
]);

let database;

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("lia-spreadsheet", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("workbooks");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}

async function readWorkbook(key) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("workbooks").objectStore("workbooks").get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function writeWorkbook(key, revision, snapshot) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("workbooks", "readwrite");
    const store = transaction.objectStore("workbooks");
    const request = store.get(key);
    let savedRevision = null;
    request.onsuccess = () => {
      if ((request.result?.revision ?? 0) !== revision) return;
      try {
        savedRevision = revision + 1;
        store.put({ ...snapshot, revision: savedRevision }, key);
      } catch (error) {
        reject(error);
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(savedRevision);
    transaction.onabort = () => reject(transaction.error);
  });
}

function saveStyles(worksheet) {
  const styles = worksheet.getStyle();
  for (const [address, css] of Object.entries(styles)) {
    // Formula reference outlines are transient UI, not cell formatting.
    if (css.includes("--lia-formula-reference-")) {
      styles[address] = css.replace(/--lia-formula-reference-(?:color|edges):[^;]*;?/g, "");
    }
  }
  return styles;
}

export function createWorkbookPersistence(course, id, options) {
  if (!options.worksheets?.length || options.worksheets.some((sheet) => sheet.persistence)) return;

  const key = JSON.stringify([course, id]);
  const authoredSheets = options.worksheets.slice();
  const sheetOrigins = new WeakMap(authoredSheets.map((sheet, index) => [sheet, index]));
  const authoredColumns = authoredSheets.map((sheet) => sheet.columns?.slice() ?? []);
  const authoredColumnOrigins = authoredColumns.map((columns) => new WeakMap(
    columns.flatMap((column, index) => column ? [[column, index]] : []),
  ));
  const restoredColumnOrigins = new WeakMap();
  let workbook;
  let mergeObserver;
  let signature;
  let revision = 0;
  let queued = false;
  let saving = false;
  let unavailable = false;

  const status = document.createElement("output");
  status.className = "lia-spreadsheet-save-status";
  status.setAttribute("role", "status");

  function fail(message) {
    unavailable = true;
    status.textContent = message;
  }

  async function restore() {
    try {
      // A template update can reuse a macro position for a different workbook.
      signature = JSON.stringify(authoredSheets.map(({ worksheetName, columns, data, csv, url, liaCellExercise }) => [
        worksheetName, columns?.map((column) => {
          const { name, title, type } = column ?? {};
          return [name, title, typeof type === "object" ? "custom" : type];
        }),
        data, csv, url,
        ...(liaCellExercise ? [liaCellExercise.required.map(({ values, ...bounds }) => bounds), liaCellExercise.locked] : []),
      ]));
      const stored = await readWorkbook(key);
      revision = stored?.revision ?? 0;
      if (stored?.signature === signature && stored.sheets?.length) {
        options.worksheets = stored.sheets.map((sheet) => {
          const original = authoredSheets[sheet.origin];
          const columns = sheet.columns.map((column) => {
            const restored = { ...authoredColumns[sheet.origin]?.[column.origin], ...column.format };
            if (column.origin !== null) restoredColumnOrigins.set(restored, column.origin);
            return restored;
          });
          const restored = {
            ...original,
            csv: undefined,
            url: undefined,
            worksheetName: sheet.name,
            minDimensions: [columns.length, sheet.data.length],
            columns,
            data: sheet.data,
            style: sheet.style,
            rows: sheet.rows,
            mergeCells: sheet.mergeCells,
          };
          if (sheet.origin !== null) sheetOrigins.set(restored, sheet.origin);
          return restored;
        });
      }
    } catch {
      fail("Local spreadsheet storage is unavailable.");
    }
  }

  function readSheet(worksheet) {
    const sheet = worksheet.getConfig();
    const data = worksheet.getData();
    const origin = sheetOrigins.get(sheet) ?? null;
    const rows = sheet.rows ? Object.assign([], sheet.rows) : undefined;
    if (rows) {
      for (const [index, row] of Object.entries(rows)) {
        if (typeof row?.height === "number") rows[index] = { ...row, height: row.height + "px" };
      }
    }
    return {
      origin,
      name: sheet.worksheetName,
      data,
      style: data.length ? saveStyles(worksheet) : {},
      columns: sheet.columns.map((column) => ({
        origin: restoredColumnOrigins.get(column) ?? authoredColumnOrigins[origin]?.get(column) ?? null,
        format: {
          title: column.title,
          width: column.width,
          name: column.name,
          ...(typeof column.type === "string" && { type: column.type }),
        },
      })),
      rows,
      // JSSpreadsheet also keeps the original DOM cells in its internal merge entries.
      mergeCells: sheet.mergeCells && Object.fromEntries(
        Object.entries(sheet.mergeCells).map(([address, dimensions]) => [address, dimensions.slice(0, 2)]),
      ),
    };
  }

  async function save() {
    queued = false;
    try {
      const sheets = workbook.worksheets.map(readSheet);
      const updatedRevision = await writeWorkbook(key, revision, { signature, sheets });
      if (updatedRevision === null) {
        fail("This workbook changed in another tab. Local saving is paused here.");
      } else {
        revision = updatedRevision;
      }
    } catch {
      fail("Spreadsheet changes could not be saved on this device.");
    } finally {
      saving = false;
      if (queued) scheduleSave();
    }
  }

  function scheduleSave() {
    if (unavailable) return;
    queued = true;
    if (saving) return;
    saving = true;
    queueMicrotask(save);
  }

  return {
    status,
    restore,
    onEvent(event, source) {
      if (event === "onload") {
        workbook = source;
        if (unavailable) return;
        // Separating merged cells does not dispatch a worksheet event in CE v5.
        mergeObserver = new MutationObserver((mutations) => {
          if (mutations.some(({ target }) => target.matches(".jss_worksheet td[data-x][data-y]"))) scheduleSave();
        });
        mergeObserver.observe(workbook.element, { subtree: true, attributeFilter: ["colspan", "rowspan"] });
      } else if (workbook && changes.has(event)) {
        scheduleSave();
      }
    },
    disconnect() {
      mergeObserver?.disconnect();
    },
  };
}

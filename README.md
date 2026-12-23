<!--
author: André Dietrich, Martin Lommatzsch
version: 1.0.0
logo: ./img/logo.png
comment: Editable spreadsheets in LiaScript.

script: ./dist/spreadsheet.js
link: ./dist/spreadsheet.css

@spreadsheet: @spreadsheet.render(@uid,```@0```)

@spreadsheet.quiz: @spreadsheet.quiz.render(@uid,```@0```)
@spreadsheet.quiz.table: @spreadsheet.render(@0,```{ sequence: null, ...(@1) }```)

@spreadsheet.quiz.render
@spreadsheet.quiz.table(@0,```@1```)

<!-- data-solution-button="off" -->
[[!]]
@spreadsheet.quiz.check(@0)
@end

@spreadsheet.quiz.check: <script>"@input" === "true" || (window.LiaSpreadsheet?.checkQuiz("spreadsheet_@0") ?? false)</script>

@spreadsheet.render
<div id="spreadsheet_@0_mount"></div>
<script>
const mount = () => window.LiaSpreadsheet.mount("spreadsheet_@0", () => (@1))
if (window.LiaSpreadsheet) {
  mount()
  "LIA: stop"
} else {
  const timeout = setTimeout(() => {
    window.removeEventListener("lia-spreadsheet-ready", ready)
    send.lia("Error: Spreadsheet assets are missing. Open the hosted course or start the local LiaScript preview.")
  }, 10000)
  function ready() {
    clearTimeout(timeout)
    try {
      mount()
      send.lia("LIA: stop")
    } catch (error) {
      send.lia(String(error))
    }
  }
  window.addEventListener("lia-spreadsheet-ready", ready, { once: true })
  "LIA: wait"
}
</script>
@end
-->

# JSSpreadsheet – LiaScript Template

                 --{{0}}--
This template lets you drop a fully‑featured spreadsheet into any LiaScript document with a single macro.
Powered by **[JSSpreadsheet](https://bossanova.uk/jspreadsheet)**, learners can sort, filter, validate and style data right inside the slide.

**Try it now** → \
https://liascript.github.io/course/?https://raw.githubusercontent.com/LiaTemplates/SpreadSheet/refs/heads/main/README.md

GitHub repo → \
https://github.com/LiaTemplates/SpreadSheet

Official docs → \
https://bossanova.uk/jspreadsheet/v5


                 --{{1}}--
Like every LiaTemplate, you have three ways to integrate it, the quickest being
copy‑and‑paste of the definition from *Sec. Implementation*.

                   {{1}}
1. **Import the latest** (may change without notice) \
   `import: https://raw.githubusercontent.com/LiaTemplates/SpreadSheet/refs/heads/main/README.md`

   For a fixed revision, replace `refs/heads/main` with a commit SHA that includes the macros and their bundled assets.

2. **Copy the definitions** into your own project.

3. **Fork / clone** this repository on GitHub.

The [import example](examples/import.md) uses the spreadsheet, formula assistance and both quiz modes in a separate LiaScript course. It can run from a local LiaScript preview of this repository.

## `@spreadsheet`

                 --{{0}}--
`@spreadsheet` embeds one or more worksheets.
The fenced code block after the macro must contain the JSON configuration that [JSSpreadsheet](https://bossanova.uk/jspreadsheet) expects.
The spreadsheet inherits the course colors and updates when the LiaScript theme changes.

````markdown
```json @spreadsheet
{
  "worksheets": [{
    "data": [
      ["Task", "Owner", "Done?"],
      ["Template", "You", true]
    ],
    "columns": [
      { "type": "text",      "title": "Task",  "width": 200 },
      { "type": "dropdown",  "title": "Owner", "source": ["You","Me"]},
      { "type": "checkbox",  "title": "Done?" }
    ]
  } ]
}
```
````

Result:

```json @spreadsheet
{
  "worksheets": [{
    "data": [
      ["Task", "Owner", "Done?"],
      ["Template", "You", true]
    ],
    "columns": [
      { "type": "text",      "title": "Task",  "width": 200 },
      { "type": "dropdown",  "title": "Owner", "source": ["You","Me"]},
      { "type": "checkbox",  "title": "Done?" }
    ]
  } ]
}
```

### Multiple worksheets

           --{{0}}--
Simply provide an array of worksheet objects:

````markdown
```json @spreadsheet
{
  "worksheets": [
    { "minDimensions": [8, 12], "worksheetName": "Expenses" },
    { "minDimensions": [5,  8], "worksheetName": "Income"   }
  ]
}
```
````

```json @spreadsheet
{
  "worksheets": [
    { "minDimensions": [8, 12], "worksheetName": "Expenses" },
    { "minDimensions": [5,  8], "worksheetName": "Income"   }
  ]
}
```

### Calculations

Type `=` in an editable cell and click another cell to insert its address. Drag across cells to insert a range, for example after `=SUM(`. The references in the formula match the colored outlines on the current worksheet. Press Enter to apply the formula or Escape to cancel.

````markdown
```json @spreadsheet
{
  "worksheets": [
    {
      "data": [
        ["Region", "Q1", "Q2", "Q3", "Q4", "Total"],
        ["North", 245000, 267000, 301000, 352000, "=SUM(B2:E2)"],
        ["South", 312000, 298000, 286000, 329000, "=SUM(B3:E3)"],
        ["East", 198000, 237000, 246000, 268000, "=SUM(B4:E4)"],
        ["West", 342000, 356000, 401000, 443000, "=SUM(B5:E5)"],
        ["Total", "=SUM(B2:B5)", "=SUM(C2:C5)", "=SUM(D2:D5)", "=SUM(E2:E5)", "=SUM(F2:F5)"]
      ],
      "columns": [
        { "type": "text", "title": "Region", "width": 100 },
        { "type": "numeric", "title": "Q1", "width": 100, "mask": "$ #,##0", "decimal": "." },
        { "type": "numeric", "title": "Q2", "width": 100, "mask": "$ #,##0", "decimal": "." },
        { "type": "numeric", "title": "Q3", "width": 100, "mask": "$ #,##0", "decimal": "." },
        { "type": "numeric", "title": "Q4", "width": 100, "mask": "$ #,##0", "decimal": "." },
        { "type": "numeric", "title": "Total", "width": 120, "mask": "$ #,##0", "decimal": "." }
      ],
      "worksheetName": "Sales Overview",
      "style": {
        "A1:F1": "background-color: var(--lia-spreadsheet-header); font-weight: bold",
        "A6:F6": "background-color: var(--lia-spreadsheet-selection); font-weight: bold",
        "F2:F5": "background-color: var(--lia-spreadsheet-surface); font-weight: bold"
      }
    },
    {
      "data": [
        ["Date", "Product", "Region", "Sales Rep", "Units", "Price", "Revenue"],
        ["2025-04-01", "Product A", "North", "John Smith", 12, 99.99, "=E2*F2"],
        ["2025-04-03", "Product B", "South", "Maria Garcia", 8, 149.99, "=E3*F3"],
        ["2025-04-05", "Product C", "East", "Robert Chen", 15, 59.99, "=E4*F4"],
        ["2025-04-08", "Product A", "West", "Lisa Wong", 10, 99.99, "=E5*F5"],
        ["2025-04-10", "Product D", "North", "James Brown", 5, 199.99, "=E6*F6"],
        ["2025-04-12", "Product B", "South", "Sarah Johnson", 7, 149.99, "=E7*F7"],
        ["2025-04-15", "Product E", "West", "Michael Lee", 20, 24.99, "=E8*F8"]
      ],
      "columns": [
        { "type": "calendar", "title": "Date", "width": 100, "format": "YYYY-MM-DD" },
        { "type": "dropdown", "title": "Product", "width": 100, "source": ["Product A", "Product B", "Product C", "Product D", "Product E"] },
        { "type": "dropdown", "title": "Region", "width": 100, "source": ["North", "South", "East", "West"] },
        { "type": "text", "title": "Sales Rep", "width": 120 },
        { "type": "numeric", "title": "Units", "width": 80 },
        { "type": "numeric", "title": "Price", "width": 100, "mask": "$ #,##0.00", "decimal": "." },
        { "type": "numeric", "title": "Revenue", "width": 120, "mask": "$ #,##0.00", "decimal": "." }
      ],
      "worksheetName": "Sales Transactions",
      "options": {
        "search": true,
        "columnSorting": true
      }
    },
    {
      "data": [
        ["Product", "Q1 Units", "Q2 Units", "Q3 Units", "Q4 Units", "Total Units", "Avg Price", "Total Revenue"],
        ["Product A", 145, 156, 187, 203, "=SUM(B2:E2)", 99.99, "=F2*G2"],
        ["Product B", 98, 112, 124, 131, "=SUM(B3:E3)", 149.99, "=F3*G3"],
        ["Product C", 205, 187, 201, 234, "=SUM(B4:E4)", 59.99, "=F4*G4"],
        ["Product D", 56, 68, 77, 85, "=SUM(B5:E5)", 199.99, "=F5*G5"],
        ["Product E", 312, 345, 367, 401, "=SUM(B6:E6)", 24.99, "=F6*G6"]
      ],
      "columns": [
        { "type": "text", "title": "Product", "width": 100 },
        { "type": "numeric", "title": "Q1 Units", "width": 80 },
        { "type": "numeric", "title": "Q2 Units", "width": 80 },
        { "type": "numeric", "title": "Q3 Units", "width": 80 },
        { "type": "numeric", "title": "Q4 Units", "width": 80 },
        { "type": "numeric", "title": "Total Units", "width": 100 },
        { "type": "numeric", "title": "Avg Price", "width": 100, "mask": "$ #,##0.00", "decimal": "." },
        { "type": "numeric", "title": "Total Revenue", "width": 120, "mask": "$ #,##0.00", "decimal": "." }
      ],
      "worksheetName": "Product Analysis"
    }
  ]
}
```
````

```json @spreadsheet
{
  "worksheets": [
    {
      "data": [
        ["Region", "Q1", "Q2", "Q3", "Q4", "Total"],
        ["North", 245000, 267000, 301000, 352000, "=SUM(B2:E2)"],
        ["South", 312000, 298000, 286000, 329000, "=SUM(B3:E3)"],
        ["East", 198000, 237000, 246000, 268000, "=SUM(B4:E4)"],
        ["West", 342000, 356000, 401000, 443000, "=SUM(B5:E5)"],
        ["Total", "=SUM(B2:B5)", "=SUM(C2:C5)", "=SUM(D2:D5)", "=SUM(E2:E5)", "=SUM(F2:F5)"]
      ],
      "columns": [
        { "type": "text", "title": "Region", "width": 100 },
        { "type": "numeric", "title": "Q1", "width": 100, "mask": "$ #,##0", "decimal": "." },
        { "type": "numeric", "title": "Q2", "width": 100, "mask": "$ #,##0", "decimal": "." },
        { "type": "numeric", "title": "Q3", "width": 100, "mask": "$ #,##0", "decimal": "." },
        { "type": "numeric", "title": "Q4", "width": 100, "mask": "$ #,##0", "decimal": "." },
        { "type": "numeric", "title": "Total", "width": 120, "mask": "$ #,##0", "decimal": "." }
      ],
      "worksheetName": "Sales Overview",
      "style": {
        "A1:F1": "background-color: var(--lia-spreadsheet-header); font-weight: bold",
        "A6:F6": "background-color: var(--lia-spreadsheet-selection); font-weight: bold",
        "F2:F5": "background-color: var(--lia-spreadsheet-surface); font-weight: bold"
      }
    },
    {
      "data": [
        ["Date", "Product", "Region", "Sales Rep", "Units", "Price", "Revenue"],
        ["2025-04-01", "Product A", "North", "John Smith", 12, 99.99, "=E2*F2"],
        ["2025-04-03", "Product B", "South", "Maria Garcia", 8, 149.99, "=E3*F3"],
        ["2025-04-05", "Product C", "East", "Robert Chen", 15, 59.99, "=E4*F4"],
        ["2025-04-08", "Product A", "West", "Lisa Wong", 10, 99.99, "=E5*F5"],
        ["2025-04-10", "Product D", "North", "James Brown", 5, 199.99, "=E6*F6"],
        ["2025-04-12", "Product B", "South", "Sarah Johnson", 7, 149.99, "=E7*F7"],
        ["2025-04-15", "Product E", "West", "Michael Lee", 20, 24.99, "=E8*F8"]
      ],
      "columns": [
        { "type": "calendar", "title": "Date", "width": 100, "format": "YYYY-MM-DD" },
        { "type": "dropdown", "title": "Product", "width": 100, "source": ["Product A", "Product B", "Product C", "Product D", "Product E"] },
        { "type": "dropdown", "title": "Region", "width": 100, "source": ["North", "South", "East", "West"] },
        { "type": "text", "title": "Sales Rep", "width": 120 },
        { "type": "numeric", "title": "Units", "width": 80 },
        { "type": "numeric", "title": "Price", "width": 100, "mask": "$ #,##0.00", "decimal": "." },
        { "type": "numeric", "title": "Revenue", "width": 120, "mask": "$ #,##0.00", "decimal": "." }
      ],
      "worksheetName": "Sales Transactions",
      "options": {
        "search": true,
        "columnSorting": true
      }
    },
    {
      "data": [
        ["Product", "Q1 Units", "Q2 Units", "Q3 Units", "Q4 Units", "Total Units", "Avg Price", "Total Revenue"],
        ["Product A", 145, 156, 187, 203, "=SUM(B2:E2)", 99.99, "=F2*G2"],
        ["Product B", 98, 112, 124, 131, "=SUM(B3:E3)", 149.99, "=F3*G3"],
        ["Product C", 205, 187, 201, 234, "=SUM(B4:E4)", 59.99, "=F4*G4"],
        ["Product D", 56, 68, 77, 85, "=SUM(B5:E5)", 199.99, "=F5*G5"],
        ["Product E", 312, 345, 367, 401, "=SUM(B6:E6)", 24.99, "=F6*G6"]
      ],
      "columns": [
        { "type": "text", "title": "Product", "width": 100 },
        { "type": "numeric", "title": "Q1 Units", "width": 80 },
        { "type": "numeric", "title": "Q2 Units", "width": 80 },
        { "type": "numeric", "title": "Q3 Units", "width": 80 },
        { "type": "numeric", "title": "Q4 Units", "width": 80 },
        { "type": "numeric", "title": "Total Units", "width": 100 },
        { "type": "numeric", "title": "Avg Price", "width": 100, "mask": "$ #,##0.00", "decimal": "." },
        { "type": "numeric", "title": "Total Revenue", "width": 120, "mask": "$ #,##0.00", "decimal": "." }
      ],
      "worksheetName": "Product Analysis"
    }
  ]
}
```

### Persistence

Edit a cell or apply a cell style, then reload the course to check your changes.
The spreadsheet saves committed values, formulas, styles and worksheet layout through LiaScript's course state. In the browser, reopen the same course and major version in the same profile to restore them. The hosted player requires `version: 1.0.0` or later to restore saved state after a reload. Spreadsheet quizzes can be answered and checked in `0.x` courses as well.
This requires LiaScript 2.5.0 or later. In a LiaScript classroom, saved workbooks follow the classroom's visibility rules for quiz answers.
Set `"localPersistence": false` at workbook level to keep changes for the current course session only.

````markdown
```json @spreadsheet
{
  "toolbar": true,
  "worksheets": [{
    "data": [["Change this text"]],
    "columns": [{ "type": "text", "title": "Note", "width": 220 }]
  }]
}
```
````

```json @spreadsheet
{
  "toolbar": true,
  "worksheets": [{
    "data": [["Change this text"]],
    "columns": [{ "type": "text", "title": "Note", "width": 220 }]
  }]
}
```

### Columns

           --{{0}}--
The `columns` property is an array of objects, where each object defines a column in the spreadsheet.
Each object can have the following properties:

- `type`: The type of the column (e.g., `text`, `numeric`, `dropdown`, etc.).
- `title`: The title of the column.
- `width`: The width of the column (in pixels).
- `source`: The source for dropdown columns (an array of values).
- `mask`: A mask for formatting the input (e.g., `€ #.##0,00`).
- `decimal`: The decimal separator (e.g., `','`).
- `multiple`: Whether the dropdown allows multiple selections (for `dropdown` type).
- `readonly`: Whether the column is read-only (for `text` type).
- `render`: The rendering method for the column (e.g., `square` for color picker).

```json
{
  "columns": [
    { "type": "text",      "title": "Task",  "width": 200 },
    { "type": "dropdown",  "title": "Owner", "source": ["You","Me"]},
    { "type": "checkbox",  "title": "Done?" }
  ]
}
```

---

__Column types at a glance__

| Type       | Description                  | Extras (examples)                       |
| ---------- | ---------------------------- | --------------------------------------- |
| `text`     | Free text                    | `readonly:true`, `mask:'AA‑999'`        |
| `numeric`  | Numbers with mask / decimals | `mask:'€ #.##0,00'`, `decimal:','`      |
| `dropdown` | Select from list             | `source:["A","B","C"]`, `multiple:true` |
| `checkbox` | Boolean                      | –                                       |
| `calendar` | Date picker                  | `format:'DD/MM/YYYY'`                   |
| `image`    | Image URL                    | –                                       |
| `color`    | Color picker                 | `render:'square'`                       |

For the full API see the [JSSpreadsheet documentation](https://bossanova.uk/jspreadsheet/v5/pro).

### Cell formatting

Set `"toolbar": true` to format cells and ranges. **Cell style** offers the built-in **Heading**, **Input** and **Result** styles.

````markdown
```json @spreadsheet
{ "toolbar": true }
```
````

```json @spreadsheet
{ "toolbar": true }
```

To define your own named styles, set `stylePresets` to a map of names to CSS declarations. Use the worksheet's `style` option to supply initial formatting.

### Sequence quiz

Enter the numbers **2, 4, 8, 16** into four adjacent cells in one row or column. You can start at any cell and use either direction. Then select **Check**.

````markdown
```json @spreadsheet.quiz
{
  "sequence": [2, 4, 8, 16],
  "worksheets": [{ "minDimensions": [5, 5] }]
}
```
````

```json @spreadsheet.quiz
{
  "sequence": [2, 4, 8, 16],
  "worksheets": [{ "minDimensions": [5, 5] }]
}
```

Use `@spreadsheet.quiz` in place of `@spreadsheet` and add a `sequence` of numbers, text or booleans to the workbook configuration. The quiz checks for the sequence in any single worksheet in this workbook. Consecutive cells in a row or column count. Other cells can contain additional entries. For a formula cell, the displayed result is checked. Numeric targets also accept a decimal comma. Text matching preserves capitalization and ignores spaces at the beginning and end.

### Fill a grid

Fill **B3:G7** with the sum of each column heading and row heading, then select **Check**. To fill the grid with formulas, enter `=B$2+$A3` in B3 and drag the fill handle across the row and down the columns. The row and column headings are locked.

````markdown
```json @spreadsheet.quiz
{
  "worksheets": [{
    "data": [
      ["Aufgabe 5"],
      ["", -30, 21, -59, -16, -84, 67],
      [18],
      [-24],
      [43],
      [-62],
      [29]
    ],
    "readOnly": ["A1:A7", "B1:G2"],
    "answers": {
      "B3:G7": [
        [-12, 39, -41, 2, -66, 85],
        [-54, -3, -83, -40, -108, 43],
        [13, 64, -16, 27, -41, 110],
        [-92, -41, -121, -78, -146, 5],
        [-1, 50, -30, 13, -55, 96]
      ]
    }
  }]
}
```
````

```json @spreadsheet.quiz
{
  "worksheets": [{
    "data": [
      ["Aufgabe 5"],
      ["", -30, 21, -59, -16, -84, 67],
      [18],
      [-24],
      [43],
      [-62],
      [29]
    ],
    "readOnly": ["A1:A7", "B1:G2"],
    "answers": {
      "B3:G7": [
        [-12, 39, -41, 2, -66, 85],
        [-54, -3, -83, -40, -108, 43],
        [13, 64, -16, 27, -41, 110],
        [-92, -41, -121, -78, -146, 5],
        [-1, 50, -30, 13, -55, 96]
      ]
    }
  }]
}
```

Add `answers` to each worksheet you want to check. For a single cell, give its expected value directly. For a range, supply one array per row with one value per cell. Every listed cell must match. A formula is checked by its displayed result. Use `readOnly` to protect individual cells or ranges in any spreadsheet. Exercise worksheets keep their row and column positions fixed so the answer addresses and given values stay in place.

### Quiz comments

Put the HTML comment directly above LiaScript's `[[!]]` quiz marker. Give the table and its checker the same name, using a distinct name such as `doubling` for each exercise in the course. Both the `sequence` and `answers` options work with this syntax.

````markdown
```json @spreadsheet.quiz.table(doubling)
{
  "sequence": [2, 4, 8],
  "worksheets": [{ "minDimensions": [4, 4] }]
}
```

<!-- data-score="2" data-hint-button="1" data-solution-button="2"
     data-text-failed="Look at the order of the numbers." -->
[[!]]
[[?]] Each number is twice the previous one.
@spreadsheet.quiz.check(doubling)
***

One possible answer is `2, 4, 8` in A1:C1.

***
````

- Set points with `data-score` and the attempt limit with `data-max-trials`. LiaScript reveals the solution when the limit is reached.
- Set `data-hint-button` and `data-solution-button` to `on`, `off` or the number of failed checks before the button appears. Add hints with `[[?]]` before the checker. Write the solution between two `***` lines after it.
- Add `data-show-partial-solution` for quizzes with cell `answers`. After a check, correct cells have a solid green outline and incorrect entries have a dashed red outline. Empty and locked cells stay neutral. Editing the workbook clears the feedback until the next check.
- Use `data-text-failed`, `data-text-solved` and `data-text-resolved` for feedback messages. [LiaScript quiz settings](https://github.com/LiaScript/docs#further-settings)

When your course imports GlobalQuiz, `@global(...)` supplies defaults and `@globalforced(...)` can override settings it controls at runtime. Put points and attempt limits directly in the quiz comment so LiaScript can apply them when it parses the quiz. [GlobalQuiz documentation](https://github.com/MINT-the-GAP/lia-globalquiz)

When your course imports lia-timer, set its options in the same quiz comment. [lia-timer documentation](https://github.com/MINT-the-GAP/lia-timer)

| Setting | Hint button | Solution button |
| --- | --- | --- |
| Duration, e.g. `10s` | `data-hint-timer` | `data-solution-timer` |
| Start, `immediate`, `oncheck` or `onclick` | `data-hint-timer-start` | `data-solution-timer-start` |
| Countdown badge, `on` or `off` | `data-hint-badge` | `data-solution-timer-badge` |
| Label for the manual start button | `data-hint-timer-start-label` | `data-solution-timer-start-label` |

## Implementation

                 --{{0}}--
The course header defines the macro and loads the compiled files from [dist/](dist/). The spreadsheet ships its own libraries and SVG icons.

```markdown
import: https://raw.githubusercontent.com/LiaTemplates/SpreadSheet/refs/heads/main/README.md
```

When copying the header into another course, use the full URLs of the compiled files in the template repository for its `script` and `link` entries.

          --{{1}}--
With that in place, your learners get an interactive, resizable Excel‑like experience—no plugins, no server, just pure client‑side JavaScript.

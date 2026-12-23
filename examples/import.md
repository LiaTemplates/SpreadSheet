<!--
author: André Dietrich, Martin Lommatzsch
language: de
version: 0.1.0
mode: Slides
import: ../README.md
-->

# Tabellenkalkulation als Import

Berechne in der dritten Spalte die Summe der beiden Zahlen in derselben Zeile. Gib in C1 `=su` ein, wähle `SUMME` und füge den Zellbereich `A1:B1` ein. Auf dem zweiten Tabellenblatt kannst du eigene Notizen eintragen.

````markdown
```json @spreadsheet
{
  "formulaLocale": "de-DE",
  "tabs": true,
  "toolbar": true,
  "worksheets": [
    { "worksheetName": "Rechnen", "data": [[2, 5, ""], [3, 7, ""], [4, 9, ""]] },
    { "worksheetName": "Notizen", "minDimensions": [3, 3] }
  ]
}
```
````

```json @spreadsheet
{
  "formulaLocale": "de-DE",
  "tabs": true,
  "toolbar": true,
  "worksheets": [
    { "worksheetName": "Rechnen", "data": [[2, 5, ""], [3, 7, ""], [4, 9, ""]] },
    { "worksheetName": "Notizen", "minDimensions": [3, 3] }
  ]
}
```

## Quizze mit Zellwerten

Trage **2, 4, 8** in drei benachbarte Zellen ein. Die Folge darf in einer Zeile oder Spalte stehen, jeweils in beiden Leserichtungen.

````markdown
```json @spreadsheet.quiz
{
  "sequence": [2, 4, 8],
  "worksheets": [{ "minDimensions": [4, 4] }]
}
```
````

```json @spreadsheet.quiz
{
  "sequence": [2, 4, 8],
  "worksheets": [{ "minDimensions": [4, 4] }]
}
```

Ergänze in **B2:C3** jeweils die Summe aus Spalten- und Zeilenwert. Die Vorgaben sind gesperrt. Du kannst in B2 mit `=B$1+$A2` beginnen und die Formel nach rechts und unten ziehen.

````markdown
```json @spreadsheet.quiz.table(summenraster)
{
  "worksheets": [{
    "data": [["", 4, 7], [2], [-1]],
    "readOnly": ["A1:C1", "A2:A3"],
    "answers": { "B2:C3": [[6, 9], [3, 6]] }
  }]
}
```

<!-- data-score="2" data-show-partial-solution data-hint-button="1" data-solution-button="2"
     data-text-failed="Prüfe, ob in jedem Feld die passende Zeilen- und Spaltenzahl addiert wird."
     data-text-solved="Alle vier Summen stimmen."
     data-text-resolved="Hier ist ein möglicher Lösungsweg." -->
[[!]]
[[?]] In B2 addierst du `4 + 2`. Mit `B$1` bleibt die Zeile 1 fest und mit `$A2` die Spalte A.
@spreadsheet.quiz.check(summenraster)
***

Setze in B2 die Formel `=B$1+$A2` ein und ziehe sie nach rechts und nach unten. So erhältst du in B2:C2 `6` und `9` und in B3:C3 `3` und `6`.

***
````

```json @spreadsheet.quiz.table(summenraster)
{
  "worksheets": [{
    "data": [["", 4, 7], [2], [-1]],
    "readOnly": ["A1:C1", "A2:A3"],
    "answers": { "B2:C3": [[6, 9], [3, 6]] }
  }]
}
```

<!-- data-score="2" data-show-partial-solution data-hint-button="1" data-solution-button="2"
     data-text-failed="Prüfe, ob in jedem Feld die passende Zeilen- und Spaltenzahl addiert wird."
     data-text-solved="Alle vier Summen stimmen."
     data-text-resolved="Hier ist ein möglicher Lösungsweg." -->
[[!]]
[[?]] In B2 addierst du `4 + 2`. Mit `B$1` bleibt die Zeile 1 fest und mit `$A2` die Spalte A.
@spreadsheet.quiz.check(summenraster)
***

Setze in B2 die Formel `=B$1+$A2` ein und ziehe sie nach rechts und nach unten. So erhältst du in B2:C2 `6` und `9` und in B3:C3 `3` und `6`.

***

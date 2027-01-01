# FCC radio exam study

A study website for the seven written FCC commercial radio operator exams. Select the elements you need, read the lessons, practice the official pool questions with explanations, take mock exams, and follow your progress.

| Element | Subject | Pool | Exam | Pass |
|---|---|---|---|---|
| 1 | Basic radio law and operating practice | 144 | 24 | 18 |
| 3 | General radiotelephone | 600 | 100 | 75 |
| 6 | Advanced radiotelegraph | 616 | 100 | 75 |
| 7 | GMDSS radio operating practices | 600 | 100 | 75 |
| 7R | Restricted GMDSS radio operating practices | 300 | 50 | 38 |
| 8 | Ship radar techniques | 300 | 50 | 38 |
| 9 | GMDSS radio maintenance practices and procedures | 300 | 50 | 38 |

The General Radiotelephone Operator License (GROL) needs Elements 1 and 3.

## Run it

Open `index.html` in a browser. No install or build step is needed. A local server also works:

```
python3 -m http.server 8000
```

To host it on GitHub Pages, open Settings, Pages, and choose "Deploy from a branch" with the root folder.

## Progress

Progress is saved in the browser on every answer. Use Progress, Export and Import to back it up or move it to another browser. When the site runs as a Claude artifact, progress also syncs between your devices.

## Files

`data/element*.js` holds one element each: a JavaScript assignment on the first line, then plain JSON with one topic per line (lesson, key facts, questions, answer, explanation), the facts sheet, and the figures. `js/app.js` is the site and `js/store.js` saves and merges progress.

## Tests

```
python3 tests/check_data.py
node tests/site.test.js      # needs Playwright
```

## Sources

Questions and keys are the public FCC commercial operator pools: Elements 1 and 3 (2009), 6 (no published date), 7 (2021), 7R and 9 (2012), and 8 (2009, updated 2024). fcc.gov blocks automated downloads, so the text was taken from published copies and cross-checked between them. Lessons, explanations and redrawn figures were written for this site. Questions marked "Check this one" have an official answer that is outdated or debatable: give the official answer in the exam. Confirm the current pool with your examiner (COLEM) before you book.

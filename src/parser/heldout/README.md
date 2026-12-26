# Held-out scorecard

Résumés the parser has never been tuned against, scored as one number. Judge every
parser change by whether that number goes up or down.

## Rules

1. Never write a parser rule or test for a specific held-out résumé.
2. When a held-out résumé fails, fix the general cause and judge by the score.
3. Add fixtures in batches from outside sources, and write the expected answers
   from the text **before** running the parser on them. Never adjust an
   expectation to match parser output.
4. Run it with `npm run heldout`. `HELDOUT_REPORT=report.json npm run heldout`
   also writes JSON, with expected and actual values for each wrong field.

## Reading the scorecard

One row per résumé: fields right / total, then the wrong fields. The test fails
only when the overall percentage is below `baseline.json`. Raise the baseline when
a change improves the score. After adding a batch, set it to the score measured
on the unchanged parser.

## Adding a résumé

Put `resumes/NN-name.txt` here (synthetic or anonymised only) and add an entry
with the same `file` to `expected.json`. A file without an entry is listed as
NOT SCORED. Field types are in `scorecard.ts`.

- `headings`: section labels as written, which the parser may drop.
- `jobs[].lines`: the bullet and description lines, without bullet markers.
  Their number is `bulletCount + descriptionLines`.
- `location` may be a list when more than one reading is right.

Scored: name, email, phone, location, job count, each job's title, employer,
dates and content, education count and each entry's institution, degree/field and
year, skills, licenses, languages and summary (where present), and "nothing lost"
(every source line's words appear somewhere in the result). Job location is
recorded but not scored.

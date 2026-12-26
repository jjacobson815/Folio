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
year, skills, licenses, languages and summary (where present), "references
hidden" (where the résumé names referees) and "nothing lost" (every source line's
words appear somewhere in the result). Job location is recorded but not scored.

## Scoring conventions

- **Lone year.** When expected `start` is a year and `end` is the same year (or
  empty), the parser is correct with that start and either no end or that year as
  end.
- **Season.** "Summer 2018" is written `2018` in `expected.json`. The year with
  or without the season is correct; a month the source did not write is wrong.
  (The parser's internal month number for a season is ignored.)
- **Part-time and seasonal suffixes.** A title ending "(Part-time)",
  ", part-time", "(seasonal)" or ", seasonal" is correct with or without the
  suffix, as long as the suffix is still somewhere in that job, such as its
  employment type.
- **List markers.** "1.", "2)", "a." and Word's "o" are not words, so dropping
  them loses nothing.
- **References.** The parser hides reference sections on purpose. A references
  block runs from a references-like heading or closing line to the next label in
  `headings`. Its lines do not count as lost when `omitReferenceText` omits them.
  Where the block has names, phones or emails, "references hidden" requires that
  none appear anywhere in the result. They are read from the résumé text: phones
  and emails in the block, and names as the two to four capitalised words that
  start a line. Anything also written outside the block is not counted.
- **Damaged text.** An entry with `"damaged": true` is a résumé damaged by copying
  (broken lines, odd bullets, page lines, mixed columns). Its key gives what the
  person meant, so its lines need not be verbatim in the source, and "nothing lost"
  is not scored for it, because dropping page lines and bullet debris is correct.

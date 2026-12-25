#!/usr/bin/env node
/* eslint-disable no-console -- command-line script: its output is the report */
/*
 * Frontend unit test coverage report, built from Vitest's coverage/coverage-summary.json
 * (run `yarn test:coverage` first). Same idea as HGNRest's scripts/test-coverage-report.js.
 *
 * Output:
 *  - coverage/test-coverage-report.md, and the same Markdown in the GitHub Actions job summary
 *  - coverage/files-needing-tests.csv, the files that still need tests, for refreshing the unit
 *    test spreadsheet (where people claim files and admins create the tasks)
 *
 * On pull requests (BASE_REF set) it lists the changed source files with their coverage and
 * fails when a NEW file in a checked folder has less function coverage than
 * MIN_NEW_FILE_COVERAGE. Existing files are only reported, so old gaps never block a PR.
 *
 * Usage: node scripts/test-coverage-report.js
 * Env:   BASE_REF=development  MIN_NEW_FILE_COVERAGE=50  COVERAGE_DIR=coverage
 */
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const COVERAGE_DIR = path.resolve(ROOT, process.env.COVERAGE_DIR || 'coverage');
const SUMMARY_FILE = path.join(COVERAGE_DIR, 'coverage-summary.json');
const REPORT_FILE = path.join(COVERAGE_DIR, 'test-coverage-report.md');
const CSV_FILE = path.join(COVERAGE_DIR, 'files-needing-tests.csv');
const MIN_NEW_FILE_COVERAGE = Number(process.env.MIN_NEW_FILE_COVERAGE || 50);
const { BASE_REF } = process.env;

// Folders whose files are expected to have unit tests. Others are still counted in the totals.
const CHECKED_FOLDERS = [
  'src/components',
  'src/actions',
  'src/reducers',
  'src/utils',
  'src/services',
  'src/hooks',
];
const TEST_FILE = /\.(test|spec)\.jsx?$/;
const SOURCE_FILE = /\.jsx?$/;

const toPosix = p => p.split(path.sep).join('/');
const pct = n => (typeof n === 'number' ? `${n.toFixed(1).replace(/\.0$/, '')}%` : 'n/a');
const isChecked = file => CHECKED_FOLDERS.some(dir => file.startsWith(`${dir}/`));

function readSummary() {
  if (!fs.existsSync(SUMMARY_FILE)) {
    console.error(
      `No ${toPosix(
        path.relative(ROOT, SUMMARY_FILE),
      )}. Run "yarn test:coverage" first (it writes json-summary).`,
    );
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(SUMMARY_FILE, 'utf8'));
  const files = {};
  Object.entries(raw).forEach(([key, value]) => {
    if (key === 'total') return;
    files[toPosix(path.relative(ROOT, key))] = value;
  });
  return { total: raw.total, files };
}

// Tests live next to the code or in a __tests__ folder beside it, and may carry a suffix
// (Foo.test.jsx, Foo.api.test.jsx). Key every test as "<folder>/<first name part>", with the
// __tests__ part removed, so Foo.jsx and folder/index.jsx can be matched to them.
function testKeys() {
  const keys = new Set();
  const walk = dir => {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(entry => {
      if (entry.name === 'node_modules') return;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (TEST_FILE.test(entry.name)) {
        const folder = toPosix(path.relative(ROOT, dir)).replace(/\/__tests__$/, '');
        keys.add(`${folder}/${entry.name.split('.')[0]}`);
      }
    });
  };
  walk(path.join(ROOT, 'src'));
  return keys;
}

function hasTestFile(file, keys) {
  const folder = path.posix.dirname(file);
  const base = path.posix.basename(file).split('.')[0];
  if (keys.has(`${folder}/${base}`)) return true;
  // folder/index.jsx is usually tested as folder/__tests__/<FolderName>.test.jsx
  return base === 'index' && keys.has(`${folder}/${path.posix.basename(folder)}`);
}

function changedFiles() {
  if (!BASE_REF) return null;
  const diff = filter =>
    execSync(`git diff --name-only --diff-filter=${filter} origin/${BASE_REF}...HEAD`, {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .map(f => f.trim())
      .filter(
        f =>
          f.startsWith('src/') &&
          SOURCE_FILE.test(f) &&
          !TEST_FILE.test(f) &&
          // helpers inside __tests__ (e.g. testHelpers.jsx) are test code, not source
          !f.includes('/__tests__/'),
      );
  return { added: new Set(diff('A')), changed: diff('AM') };
}

function folderOf(file) {
  const parts = file.split('/');
  return parts.length > 2 ? `${parts[0]}/${parts[1]}` : parts[0];
}

function prSection(rows, out) {
  const pr = changedFiles();
  const failures = [];
  if (!pr) return failures;
  out.push(`### Source files changed in this PR (compared with \`${BASE_REF}\`)`, '');
  if (pr.changed.length === 0) {
    out.push('No source files changed.', '');
    return failures;
  }
  out.push(
    '| File | New file | Functions covered | Lines covered | Has a test file |',
    '|---|:---:|---:|---:|:---:|',
  );
  pr.changed.forEach(file => {
    const row = rows.find(r => r.file === file);
    const isNew = pr.added.has(file);
    const functions = row ? row.functions : 0;
    if (isNew && isChecked(file) && functions < MIN_NEW_FILE_COVERAGE) {
      failures.push({ file, functions });
    }
    out.push(
      `| \`${file}\` | ${isNew ? 'yes' : ''} | ${row ? pct(functions) : 'not measured'} | ${
        row ? pct(row.lines) : 'not measured'
      } | ${row?.hasTestFile ? 'yes' : 'no'} |`,
    );
  });
  out.push('');
  if (failures.length) {
    const folderList = CHECKED_FOLDERS.map(d => '`' + d + '`').join(', ');
    out.push(
      `**Failed:** new files in ${folderList} need at least ${MIN_NEW_FILE_COVERAGE}% of their functions covered by tests:`,
      '',
    );
    failures.forEach(f => out.push(`- \`${f.file}\`: ${pct(f.functions)}`));
    out.push('');
  }
  return failures;
}

function main() {
  const { total, files } = readSummary();
  const keys = testKeys();
  const rows = Object.entries(files).map(([file, m]) => ({
    file,
    lines: m.lines.pct,
    functions: m.functions.pct,
    linesCovered: m.lines.covered,
    linesTotal: m.lines.total,
    hasTestFile: hasTestFile(file, keys),
  }));

  const out = ['## Frontend unit test coverage report', ''];
  out.push(
    `**Overall:** lines ${pct(total.lines.pct)}, statements ${pct(
      total.statements.pct,
    )}, functions ${pct(total.functions.pct)}, branches ${pct(total.branches.pct)}`,
    '',
  );

  const folders = {};
  rows.forEach(r => {
    const key = folderOf(r.file);
    folders[key] = folders[key] || { covered: 0, total: 0, files: 0, noTests: 0 };
    folders[key].covered += r.linesCovered;
    folders[key].total += r.linesTotal;
    folders[key].files += 1;
    if (!r.hasTestFile && r.functions < MIN_NEW_FILE_COVERAGE) folders[key].noTests += 1;
  });
  out.push(
    `| Folder | Files | Files still needing tests | Line coverage |`,
    '|---|---:|---:|---:|',
  );
  Object.entries(folders)
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([folder, f]) => {
      out.push(
        `| \`${folder}\` | ${f.files} | ${f.noTests} | ${pct(
          f.total ? (f.covered / f.total) * 100 : 100,
        )} |`,
      );
    });
  out.push(
    '',
    `_A file still needs tests when it has no test file of its own and less than ${MIN_NEW_FILE_COVERAGE}% of its functions are covered._`,
    '',
  );

  const failures = prSection(rows, out);

  const checkedRows = rows.filter(r => isChecked(r.file));
  const stillNeeded = checkedRows
    .filter(r => !r.hasTestFile && r.functions < MIN_NEW_FILE_COVERAGE)
    .sort((a, b) => a.file.localeCompare(b.file));
  out.push(
    `<details><summary>Files still needing tests (${stillNeeded.length} of ${checkedRows.length} in checked folders)</summary>`,
    '',
    '| File | Functions covered | Lines covered |',
    '|---|---:|---:|',
  );
  stillNeeded.forEach(r => out.push(`| \`${r.file}\` | ${pct(r.functions)} | ${pct(r.lines)} |`));
  out.push('', '</details>', '');

  // The list for the unit test spreadsheet, ready to paste. Claiming and assigning stay in the sheet.
  const quote = value => `"${String(value).replaceAll('"', '""')}"`;
  const csv = [['File', 'Functions covered', 'Lines covered'].map(quote).join(',')];
  stillNeeded.forEach(r => csv.push([r.file, pct(r.functions), pct(r.lines)].map(quote).join(',')));
  fs.writeFileSync(CSV_FILE, `${csv.join('\n')}\n`);
  out.push(
    `The list for the unit test spreadsheet is \`${toPosix(
      path.relative(ROOT, CSV_FILE),
    )}\` in the frontend-coverage-report artifact.`,
    '',
  );

  const markdown = out.join('\n');
  fs.writeFileSync(REPORT_FILE, markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
  }
  console.log(
    `Coverage report written to ${toPosix(path.relative(ROOT, REPORT_FILE))}: ${
      stillNeeded.length
    } of ${checkedRows.length} files in checked folders still need tests.`,
  );
  if (failures.length) {
    failures.forEach(f =>
      console.error(`New file without enough tests: ${f.file} (${pct(f.functions)} of functions)`),
    );
    process.exit(1);
  }
}

main();

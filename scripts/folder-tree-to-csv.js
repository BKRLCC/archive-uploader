#!/usr/bin/env node
// Writes a folder tree to a CSV file: one row per file, one column per level.
// Folder cells are prefixed with "/" and the file name always goes in the last column,
// so a file higher up the tree has blank cells between its folders and its name.
//
// Usage: node scripts/folder-tree-to-csv.js <folder> [--depth N] [--out file.csv]

const fs = require('fs');
const path = require('path');

const USAGE = 'Usage: node scripts/folder-tree-to-csv.js <folder> [--depth N] [--out file.csv]';
// OS junk files that aren't dot-files: macOS custom folder icons ("Icon\r") and Windows metadata.
const HIDDEN_NAMES = new Set(['Icon\r', 'Thumbs.db', 'desktop.ini']);

function fail(message) {
  console.error(`${message}\n${USAGE}`);
  process.exit(1);
}

function parseDepth(value) {
  if (!/^[1-9]\d*$/.test(value)) fail(`--depth must be a positive whole number, got "${value}"`);
  return Number(value);
}

function parseArgs(argv) {
  const opts = { folder: undefined, depth: Infinity, out: undefined };

  // Without "--" (npm run tree-csv <folder> --depth=4), npm keeps the options for itself
  // and only passes them on as npm_config_* environment variables.
  if (process.env.npm_lifecycle_event) {
    const { npm_config_depth: depth, npm_config_out: out } = process.env;
    if (depth) opts.depth = parseDepth(depth);
    if (out && out !== 'true') opts.out = out;
  }

  for (let i = 0; i < argv.length; i++) {
    const [arg, inlineValue] = argv[i].startsWith('--') && argv[i].includes('=')
      ? [argv[i].slice(0, argv[i].indexOf('=')), argv[i].slice(argv[i].indexOf('=') + 1)]
      : [argv[i], undefined];
    if (arg === '-h' || arg === '--help') {
      console.log(USAGE);
      process.exit(0);
    } else if (arg === '--depth' || arg === '--out') {
      const value = inlineValue ?? argv[++i];
      if (value === undefined) fail(`Missing value for ${arg}`);
      if (arg === '--depth') {
        opts.depth = parseDepth(value);
      } else {
        opts.out = value;
      }
    } else if (arg.startsWith('-')) {
      fail(`Unknown option: ${arg}`);
    } else if (opts.folder === undefined) {
      opts.folder = arg;
    } else {
      const hint = process.env.npm_lifecycle_event
        ? '\nWith npm run, put "--" before the script arguments: npm run tree-csv -- <folder> --out file.csv'
        : '';
      fail(`Unexpected argument: ${arg}${hint}`);
    }
  }
  if (opts.folder === undefined) fail('Missing folder');
  return opts;
}

const isHidden = (name) => name.startsWith('.') || HIDDEN_NAMES.has(name);

const csvCell = (value) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

function walk(dir, folders, maxDepth, outPath, files) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    console.warn(`Skipping unreadable folder: ${dir} (${err.code})`);
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));

  const depth = folders.length + 1;
  for (const entry of entries) {
    if (isHidden(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (depth < maxDepth) walk(full, [...folders, entry.name], maxDepth, outPath, files);
    } else if (entry.isFile() && full !== outPath) {
      files.push({ folders, name: entry.name });
    }
  }
}

function main() {
  // npm run changes the working directory to the repo root; INIT_CWD is where the user ran it.
  const baseDir = process.env.INIT_CWD || process.cwd();
  const opts = parseArgs(process.argv.slice(2));
  const root = path.resolve(baseDir, opts.folder);

  let stat;
  try {
    stat = fs.statSync(root);
  } catch {
    fail(`Folder not found: ${root}`);
  }
  if (!stat.isDirectory()) fail(`Not a folder: ${root}`);

  const outPath = opts.out
    ? path.resolve(baseDir, opts.out)
    : path.join(root, `${path.basename(root)}-tree.csv`);

  const files = [];
  walk(root, [], opts.depth, outPath, files);

  const columnCount = Number.isFinite(opts.depth)
    ? opts.depth
    : Math.max(1, ...files.map((f) => f.folders.length + 1));
  const header = Array.from({ length: columnCount }, (_, i) => `Level ${i + 1}`);
  const rows = files.map(({ folders, name }) => {
    const row = Array(columnCount).fill('');
    folders.forEach((folder, i) => (row[i] = `/${folder}`));
    row[columnCount - 1] = name;
    return row;
  });

  const lines = [header, ...rows].map((r) => r.map(csvCell).join(','));
  // BOM so Excel opens the UTF-8 file correctly
  fs.writeFileSync(outPath, '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
  console.log(`Wrote ${rows.length} rows to ${outPath}`);
}

main();

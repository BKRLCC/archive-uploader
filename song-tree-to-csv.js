#!/usr/bin/env node
// Walks the song delivery folder and writes genre / songset / performance event rows to a CSV.
// Level 1 = genre folder, level 2 = songset folder, level 3 = audio/video file (performance event).
// Media files directly inside a genre folder get an empty songset. Anything deeper is ignored.

const fs = require('fs');
const path = require('path');

const ROOT = process.argv[2] || __dirname;
const OUT = process.argv[3] || path.join(ROOT, 'song-tree.csv');
const MAX_DEPTH = 3;
const MEDIA_EXTS = new Set([
  '.mp3', '.wav', '.aif', '.aiff', '.m4a', '.flac', '.ogg', '.aac', '.wma',
  '.mp4', '.mov', '.m4v', '.vob', '.avi', '.mkv', '.mpg', '.mpeg', '.wmv',
]);

const rows = [];

function walk(dir, parts) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    console.warn(`Skipping unreadable folder: ${dir} (${err.code})`);
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    const depth = parts.length + 1;

    if (entry.isDirectory()) {
      if (depth < MAX_DEPTH) walk(full, [...parts, entry.name]);
    } else if (entry.isFile() && depth > 1 && MEDIA_EXTS.has(path.extname(entry.name).toLowerCase())) {
      const [genre, songset = ''] = parts;
      rows.push([genre, songset, entry.name]);
    }
  }
}

const csvCell = (value) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

walk(ROOT, []);

const lines = [['genre', 'songset', 'performance event'], ...rows].map((r) => r.map(csvCell).join(','));
// BOM so Excel opens the UTF-8 file correctly
fs.writeFileSync(OUT, '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
console.log(`Wrote ${rows.length} rows to ${OUT}`);

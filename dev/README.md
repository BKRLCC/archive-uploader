## Publish a new release

Releases are built by GitHub Actions. Pushing a version tag triggers native
builds for Apple Silicon, Intel macOS and Windows; the macOS builds are signed
and notarised, and every artifact is attached to a single GitHub release.

1. Bump the version and commit the tag:

   ```
   npm version patch
   ```

2. Push the version commit and tag to origin:
   ```
   git push && git push --tags
   ```

The `publish.yml` workflow then builds every platform and creates the release.

### Required repository secrets (macOS signing/notarisation + maps)

- `APPLE_CERTIFICATE` — Developer ID Application certificate exported as a
  `.p12`, base64-encoded
- `APPLE_CERTIFICATE_PASSWORD` — password for the `.p12`
- `APPLE_ID` — Apple ID email used for notarisation
- `APPLE_ID_PASSWORD` — app-specific password for that Apple ID
- `APPLE_TEAM_ID` — Apple Developer team ID
- `MAPBOX_ACCESS_TOKEN` — embedded in the build so the map picker works

Note: `macos-latest` builds Apple Silicon (arm64) and `macos-26-intel` builds Intel
(x64). Windows is built unsigned for now (SmartScreen shows a "Run anyway"
prompt).

## For local build (fallback)

Build and publish to GitHub Releases from your machine (host architecture only):

```
export $(cat .env | xargs) && npm run publish
```

## Export a folder tree to CSV

`scripts/folder-tree-to-csv.js` lists every file in a folder as a CSV row, with one
column per folder level. It has no dependencies, so you can also copy it anywhere
and run it with `node`.

```
npm run tree-csv -- <folder> [--depth N] [--out file.csv]
```

Put `--` after `tree-csv` so npm hands the options to the script rather than
treating them as its own. (`--depth=N` and `--out=file.csv` also work without it.)

- `--depth N` sets how many levels to read. Level 1 is the contents of `<folder>`.
  Files deeper than that are ignored. With no `--depth`, the whole tree is read.
- `--out` defaults to `<folder>/<folder-name>-tree.csv`.
- Folder cells start with `/`. The file name always goes in the last column, so
  files higher up the tree have blank cells before their name.
- Hidden files and folders (names starting with `.`, plus `Icon\r`, `Thumbs.db`
  and `desktop.ini`) are skipped. Folders with no files don't appear.

For example, `npm run tree-csv -- ~/Music --depth 3` gives rows like:

```
Level 1,Level 2,Level 3
/Manikay,/20061018 Gumatj funeral,20061018IB03.mp3
/Manikay,,notes.txt
,,README.txt
```

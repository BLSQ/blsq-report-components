// Prints, in markdown, the bundle size and the coverage of a folder, compared to another one if given
// usage: node scripts/buildReport.mjs . ../base
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const BUNDLES = ["dist/index.es.js", "dist/index.js"];
const METRICS = ["lines", "branches", "functions"];

const read = (dir) => {
  const coverageFile = join(dir, "coverage/coverage-summary.json");
  if (!BUNDLES.every((file) => existsSync(join(dir, file))) || !existsSync(coverageFile)) {
    return undefined;
  }
  const { total, ...files } = JSON.parse(readFileSync(coverageFile, "utf8"));
  const root = realpathSync(dir);
  return {
    sizes: Object.fromEntries(
      BUNDLES.map((file) => {
        const content = readFileSync(join(dir, file));
        return [file, { raw: content.length / 1000, gzip: gzipSync(content).length / 1000 }];
      }),
    ),
    total,
    files: Object.fromEntries(Object.entries(files).map(([path, coverage]) => [relative(root, path), coverage])),
  };
};

const change = (current, base, unit) => {
  if (base === undefined) {
    return "";
  }
  const diff = (current - base).toFixed(1);
  return Number(diff) === 0 ? " (=)" : ` (${diff > 0 ? "+" : ""}${diff}${unit})`;
};

export const toMarkdown = (current, base) => {
  const size = (file, kind) =>
    `${current.sizes[file][kind].toFixed(1)} kB${change(current.sizes[file][kind], base?.sizes[file][kind], " kB")}`;
  const percent = (coverage, baseCoverage) =>
    `${coverage.pct.toFixed(1)}%${change(coverage.pct, baseCoverage?.pct, "")}`;

  const lines = [
    "### Build report",
    "",
    "| bundle | size | gzip |",
    "| --- | --- | --- |",
    ...Object.keys(current.sizes).map((file) => `| ${file} | ${size(file, "raw")} | ${size(file, "gzip")} |`),
    "",
    `| coverage | ${METRICS.join(" | ")} |`,
    "| --- | --- | --- | --- |",
    `| total | ${METRICS.map((metric) => percent(current.total[metric], base?.total[metric])).join(" | ")} |`,
  ];

  if (base) {
    const changed = Object.keys(current.files).filter(
      (file) => current.files[file].lines.pct !== (base.files[file]?.lines.pct ?? 0),
    );
    if (changed.length > 0) {
      lines.push(
        "",
        `<details><summary>Coverage changed in ${changed.length} file(s)</summary>`,
        "",
        "| file | lines |",
        "| --- | --- |",
        ...changed.sort().map((file) => `| ${file} | ${percent(current.files[file].lines, base.files[file]?.lines)} |`),
        "",
        "</details>",
      );
    }
  } else {
    lines.push("", "Nothing to compare to: the target branch has no build or coverage.");
  }
  return lines.join("\n") + "\n";
};

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir = ".", baseDir] = process.argv.slice(2);
  const current = read(dir);
  if (!current) {
    throw new Error(`no build or coverage in ${dir}, run first: bun run build && bun run test:coverage`);
  }
  process.stdout.write(toMarkdown(current, baseDir && read(baseDir)));
}

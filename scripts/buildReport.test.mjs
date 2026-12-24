// @vitest-environment node
import { toMarkdown } from "./buildReport.mjs";

const coverage = (pct) => ({ lines: { pct }, branches: { pct }, functions: { pct } });
const report = (raw, total, files) => ({
  sizes: { "dist/index.js": { raw, gzip: 100 } },
  total: coverage(total),
  files: Object.fromEntries(Object.entries(files).map(([file, pct]) => [file, coverage(pct)])),
});

describe("build report", () => {
  it("shows the changes, and only the files with another coverage", () => {
    const base = report(500, 20, { "src/same.js": 50, "src/better.js": 0, "src/worse.js": 80 });
    const current = report(501.5, 30, { "src/same.js": 50, "src/better.js": 90, "src/worse.js": 70, "src/new.js": 60 });

    const markdown = toMarkdown(current, base);

    expect(markdown).toContain("| dist/index.js | 501.5 kB (+1.5 kB) | 100.0 kB (=) |");
    expect(markdown).toContain("| total | 30.0% (+10.0) | 30.0% (+10.0) | 30.0% (+10.0) |");
    expect(markdown).toContain("Coverage changed in 3 file(s)");
    expect(markdown).toContain("| src/better.js | 90.0% (+90.0) |");
    expect(markdown).toContain("| src/worse.js | 70.0% (-10.0) |");
    expect(markdown).toContain("| src/new.js | 60.0% |");
    expect(markdown).not.toContain("src/same.js");
  });

  it("works without anything to compare to", () => {
    const markdown = toMarkdown(report(500, 20, {}), undefined);

    expect(markdown).toContain("| total | 20.0% | 20.0% | 20.0% |");
    expect(markdown).toContain("Nothing to compare to");
  });
});

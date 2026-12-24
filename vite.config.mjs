import { defineConfig } from "vitest/config";

export default defineConfig({
  oxc: { jsx: { runtime: "classic" } },
  build: {
    target: "es2015", // the report apps are on webpack 4, which can't parse recent syntax
    minify: false,
    sourcemap: true,
    emptyOutDir: false, // keep dist available to linked apps while rebuilding (start)
    lib: {
      entry: "src/index.js",
      formats: ["es", "cjs"],
      fileName: (format) => (format === "es" ? "index.es.js" : "index.js"),
    },
    rolldownOptions: {
      // every package is provided by the app, except the syntax helpers it doesn't have
      external: /^(?!@oxc-project\/)[^./\0]/,
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    coverage: { include: ["src/**/*.{js,jsx}"], reporter: ["text-summary", "json-summary", "html"] },
  },
});

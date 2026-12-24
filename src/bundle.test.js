// @vitest-environment node
import { parse } from "acorn";
import { build } from "vite";

const EXPORTS = [
  "App",
  "AppDrawer",
  "BrowseDataPlugin",
  "Cell",
  "CompleteDataSetButton",
  "CompositeInvoices",
  "ContractPlugin",
  "ContractService",
  "DataEntryPlugin",
  "DatePeriods",
  "DecisionTable",
  "Dhis2",
  "Dhis2Formula",
  "Dhis2Input",
  "EditIasoFormButton",
  "ExtensionsComponent",
  "GenericInvoices",
  "HesabuFormula",
  "HesabuIcon",
  "IasoIcon",
  "IncentivePlugin",
  "IndicatorEvaluator",
  "InvoicePlugin",
  "InvoiceSelectionContainer",
  "NumberFormatter",
  "Orbf2",
  "Orbf2Icon",
  "PeriodPicker",
  "PluginRegistry",
  "PyramidPlugin",
  "Values",
  "Warning",
  "configureI18N",
  "generateCalculator",
  "getVisibleAndOrderedActivities",
  "indexBy",
  "toOrgUnitFacts",
];

// the report apps are on webpack 4: they fail to parse anything more recent
const parseAsEs2015 = (code) => {
  try {
    return parse(code, { ecmaVersion: 2015, sourceType: "module" }).body;
  } catch (error) {
    const line = error.loc ? code.split("\n")[error.loc.line - 1] : "";
    throw new Error(`the bundle is not valid es2015: ${error.message}\n${line}`);
  }
};

describe("bundle", () => {
  let bundles;

  beforeAll(async () => {
    const outputs = await build({ logLevel: "silent", build: { write: false } });
    bundles = Object.fromEntries(outputs.flatMap(({ output }) => output.map((file) => [file.fileName, file.code])));
  });

  it("is valid es2015, as es module and as commonjs", () => {
    parseAsEs2015(bundles["index.es.js"]);
    parseAsEs2015(bundles["index.js"]);
  });

  it("exports what the report apps import", () => {
    const exported = parseAsEs2015(bundles["index.es.js"])
      .filter((node) => node.type === "ExportNamedDeclaration")
      .flatMap((node) => node.specifiers.map((specifier) => specifier.exported.name));

    expect(exported.sort()).toEqual(EXPORTS);
  });

  it("lets the app provide the packages, but includes the syntax helpers it does not have", () => {
    const imported = parseAsEs2015(bundles["index.es.js"])
      .filter((node) => node.type === "ImportDeclaration")
      .map((node) => node.source.value);

    expect(imported).toEqual(expect.arrayContaining(["react", "@material-ui/core", "lodash"]));
    expect(imported.filter((name) => name.startsWith("@oxc-project/"))).toEqual([]);
  });

  it("keeps the environment variables, replaced when building the app", () => {
    expect(bundles["index.es.js"]).toContain("process.env.REACT_APP_DHIS2_URL");
    expect(bundles["index.es.js"]).toContain("process.env.NODE_ENV");
  });
});

// @vitest-environment node
import { getInstance } from "d2/lib/d2";
import "./Arrays";
import Dhis2 from "./Dhis2";

vi.mock("d2/lib/d2", () => ({ init: vi.fn(), getInstance: vi.fn(), getManifest: vi.fn() }));

const dataValue = (id, value = "1") => ({
  dataElement: "de" + id,
  period: "2016Q1",
  orgUnit: "ou1",
  categoryOptionCombo: "coc1",
  value,
});

const request = (fields = {}) => ({
  orgUnit: { id: "ou1" },
  year: "2016",
  monthlyPeriods: ["201601"],
  quarterPeriods: ["2016Q1"],
  yearlyPeriods: ["2016"],
  yearlyJulyPeriods: ["2015July"],
  invoiceType: { dataElementGroups: ["group1"], dataSets: ["ds1"] },
  ...fields,
});

// answers: data values by kind of query
const load = async (invoiceRequest, { fromGroups, fromDataSets } = {}) => {
  const get = vi.fn(async (url) => ({ dataValues: url.includes("dataElementGroup=") ? fromGroups : fromDataSets }));
  getInstance.mockResolvedValue({ Api: { getApi: () => ({ get }) } });
  const { dataValues } = await new Dhis2({ disableInitialize: true }).getInvoiceValues(invoiceRequest);
  const queries = get.mock.calls.map(([url]) => new URL(url, "http://dhis2/").searchParams);
  return { dataValues, queries };
};

describe("getInvoiceValues", () => {
  it("asks the values of the groups and of the datasets, for all the periods", async () => {
    const { queries } = await load(request());

    expect(queries.map((q) => [q.getAll("dataElementGroup"), q.getAll("dataSet")])).toEqual([
      [["group1"], []],
      [[], ["ds1"]],
    ]);
    for (const query of queries) {
      expect(query.getAll("orgUnit")).toEqual(["ou1"]);
      expect(new Set(query.getAll("period"))).toEqual(new Set(["2016", "201601", "2016Q1", "2015July"]));
    }
  });

  it("splits the org units, dhis2 refuses the long urls", async () => {
    const orgUnits = Array.from({ length: 450 }, (_, index) => ({ id: "ou" + index }));
    const invoiceType = { dataElementGroups: ["group1"], dataSets: [] };

    const { queries } = await load(request({ orgUnits, invoiceType }));

    expect(queries.map((q) => q.getAll("orgUnit").length)).toEqual([200, 200, 50]);
    expect(queries.flatMap((q) => q.getAll("orgUnit"))).toEqual(orgUnits.map((ou) => ou.id));
  });

  it("returns no values when dhis2 has none", async () => {
    expect((await load(request())).dataValues).toEqual([]);
  });

  it("keeps once a value coming from a group and a dataset, or its amount would be doubled", async () => {
    const { categoryOptionCombo, ...others } = dataValue(1);
    const otherFieldsOrder = { categoryOptionCombo, ...others };

    const { dataValues } = await load(request(), {
      fromGroups: [dataValue(1), dataValue(2)],
      fromDataSets: [otherFieldsOrder, dataValue(2, "5"), dataValue(3)],
    });

    expect(dataValues).toEqual([dataValue(1), dataValue(2), dataValue(2, "5"), dataValue(3)]);
  });

  // known bug: compares each value with all the others: 4000 values take 1 second, 20 000 take 20
  it.fails("stays fast with a lot of values", async () => {
    const values = () => Array.from({ length: 2000 }, (_, index) => dataValue(index));
    const start = performance.now();

    const { dataValues } = await load(request(), { fromGroups: values(), fromDataSets: values() });

    expect(dataValues).toHaveLength(2000);
    expect(performance.now() - start).toBeLessThan(250);
  });
});

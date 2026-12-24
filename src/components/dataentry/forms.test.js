// @vitest-environment node
import { buildFormData } from "./forms";
import PluginRegistry from "../core/PluginRegistry";

const quarterly = { id: "dsQuarterly", periodType: "Quarterly", access: { data: { write: true } } };
const monthly = { id: "dsMonthly", periodType: "Monthly", access: { data: { write: false } } };
const dataElement = { id: "de1", name: "Data element 1" };

const setup = async ({ registrations = [], dataValues = [], setDataValue = async () => {} } = {}) => {
  const api = {
    registrations,
    get: vi.fn(async (resource) => {
      switch (resource) {
        case "dataSets":
          return { dataSets: [quarterly, monthly].map((ds) => ({ ...ds, dataSetElements: [{ dataElement }] })) };
        case "completeDataSetRegistrations":
          return { completeDataSetRegistrations: api.registrations };
        case "categoryOptionCombos":
          return { categoryOptionCombos: [{ id: "defaultCoc" }] };
        case "/dataValueSets":
          return { dataValues };
        default:
          throw new Error("unexpected call to " + resource);
      }
    }),
    post: vi.fn(async () => {}),
    delete: vi.fn(async () => {}),
  };
  const calculator = {
    setIndexedValues: vi.fn(),
    setDefaultCoc: vi.fn(),
    resetCachedCalculations: vi.fn(),
    quantity_amount_ou1_2016Q1: () => 42,
    quantity_act1_amount_ou1_2016Q1: () => 7,
  };
  const dhis2 = { setDataValue: vi.fn(setDataValue) };
  const setFormData = vi.fn();
  const formData = await buildFormData({
    dhis2,
    api,
    dataEntryCode: "quantity",
    activeContract: { orgUnit: { id: "ou1" } },
    dataEntryRegistry: {
      getDataEntry: () => ({ code: "quantity", dataSetId: "dsQuarterly" }),
      getCalculator: () => calculator,
    },
    period: "2016Q1",
    setFormData,
  });
  return { api, calculator, dhis2, formData, setFormData };
};

const dataValue = (value, categoryOptionCombo = "defaultCoc") => ({
  orgUnit: "ou1",
  period: "2016Q1",
  dataElement: "de1",
  categoryOptionCombo,
  value,
});

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("reading the form", () => {
  it("finds the values, by default for the default category option combo and the form period", async () => {
    const { formData } = await setup({ dataValues: [dataValue("10"), dataValue("20", "coc1")] });

    expect(formData.getValue("de1").value).toBe("10");
    expect(formData.getValue("de1.coc1").value).toBe("20");
    expect(formData.getValue("de1", "2016Q2")).toBeUndefined();
    expect(formData.dataElementsById).toEqual({ de1: dataElement });
  });

  it("finds the calculated values of a package or an activity", async () => {
    const { formData } = await setup();
    const hesabuPackage = { code: "quantity" };

    expect(formData.getCalculatedValue(hesabuPackage, "amount", "2016Q1")).toBe(42);
    expect(formData.getCalculatedValue(hesabuPackage, "amount", "2016Q1", undefined, { code: "act1" })).toBe(7);
    expect(formData.getCalculatedValue(hesabuPackage, "unknown", "2016Q1")).toBeUndefined();
  });

  it("knows if a dataset is writable", async () => {
    const { formData } = await setup();

    expect(formData.isDataWritable()).toBe(true);
    expect(formData.isDataWritable("dsMonthly")).toBe(false);
    expect(formData.areDataWritable(["dsQuarterly"])).toBe(true);
  });

  // known bug: compares the datasets to their ids, so never finds a read only dataset
  it.fails("knows if some of the datasets are read only", async () => {
    const { formData } = await setup();

    expect(formData.areDataWritable(["dsQuarterly", "dsMonthly"])).toBe(false);
  });
});

describe("updating a value", () => {
  it("saves it, then refreshes the form and the calculations", async () => {
    const { formData, dhis2, calculator, setFormData } = await setup({ dataValues: [dataValue("10")] });

    await formData.updateValue({ dataElement: "de1", value: "11" });

    expect(dhis2.setDataValue.mock.calls).toEqual([
      [{ de: "de1", co: "defaultCoc", ds: "dsQuarterly", ou: "ou1", pe: "2016Q1", value: "11" }],
    ]);
    const updated = setFormData.mock.calls[0][0];
    expect(updated.getValue("de1").value).toBe("11");
    expect(updated.isModified("de1")).toBe(true);
    expect(updated.isUpdating("de1")).toBe(false);
    expect(calculator.resetCachedCalculations).toHaveBeenCalledTimes(1);
  });

  it("keeps the previous value and exposes the error when dhis2 refuses it", async () => {
    const { formData, setFormData } = await setup({
      dataValues: [dataValue("10")],
      setDataValue: async () => {
        throw new Error("value_not_numeric");
      },
    });

    await formData.updateValue({ dataElement: "de1", value: "abc" });

    const updated = setFormData.mock.calls[0][0];
    expect(updated.getValue("de1").value).toBe("10");
    expect(updated.isInvalid("de1")).toBe(true);
    expect(updated.getError("de1")).toBe("value_not_numeric");
    expect(updated.isUpdating("de1")).toBe(false);
  });

  it("ignores a second update of the same value while saving", async () => {
    const { formData, dhis2 } = await setup();

    await Promise.all([
      formData.updateValue({ dataElement: "de1", value: "1" }),
      formData.updateValue({ dataElement: "de1", value: "2" }),
    ]);

    expect(dhis2.setDataValue).toHaveBeenCalledTimes(1);
  });
});

describe("dataset completion", () => {
  const registration = (fields = {}) => ({ dataSet: "dsQuarterly", period: "2016Q1", ...fields });
  const posted = (completed) => [
    "completeDataSetRegistrations",
    {
      completeDataSetRegistrations: [{ dataSet: "dsQuarterly", period: "2016Q1", organisationUnit: "ou1", completed }],
    },
  ];

  it.each([
    ["no registration", [], false],
    ["registration without flag (old dhis2)", [registration()], true],
    ["completed", [registration({ completed: true })], true],
    ["reopened", [registration({ completed: false })], false],
    ["completed for another period", [registration({ period: "2015Q4", completed: true })], false],
  ])("%s: complete is %s", async (_name, registrations, expected) => {
    const { formData } = await setup({ registrations });

    expect(formData.isDataSetComplete()).toBe(expected);
    expect(formData.areDataSetsComplete(["dsQuarterly"])).toBe(expected);
  });

  it("a monthly dataset is complete once its 3 months are", async () => {
    const months = ["201601", "201602", "201603"].map((period) => ({ dataSet: "dsMonthly", period, completed: true }));
    const all = await setup({ registrations: months });
    const missingOne = await setup({ registrations: months.slice(0, 2) });

    expect(all.formData.areDataSetsComplete(["dsMonthly"])).toBe(true);
    expect(missingOne.formData.areDataSetsComplete(["dsMonthly"])).toBe(false);
  });

  it("completes, starts the calculations and refreshes the form", async () => {
    const calculate = vi.fn();
    PluginRegistry.register({ key: "test", extensions: { "invoices.hesabu": [{ calculate }] } });
    const { api, formData, setFormData } = await setup();
    api.registrations = [registration({ completed: true })];

    await formData.toggleComplete(["calculation1"], "dsQuarterly", "2016Q1");

    expect(api.post.mock.calls).toEqual([posted(true)]);
    expect(calculate.mock.calls).toEqual([["calculation1"]]);
    expect(setFormData.mock.calls[0][0].isDataSetComplete()).toBe(true);
  });

  it("reopens with the completed flag, without starting the calculations", async () => {
    const calculate = vi.fn();
    PluginRegistry.register({ key: "test", extensions: { "invoices.hesabu": [{ calculate }] } });
    const { api, formData } = await setup({ registrations: [registration({ completed: true })] });

    await formData.toggleComplete(["calculation1"], "dsQuarterly", "2016Q1");

    expect(api.post.mock.calls).toEqual([posted(false)]);
    expect(api.delete).not.toHaveBeenCalled();
    expect(calculate).not.toHaveBeenCalled();
  });

  it("reopens by deleting the registration on an old dhis2", async () => {
    const { api, formData } = await setup({ registrations: [registration()] });

    await formData.toggleComplete(undefined, "dsQuarterly", "2016Q1");

    expect(api.delete.mock.calls).toEqual([
      ["completeDataSetRegistrations?ds=dsQuarterly&pe=2016Q1&ou=ou1&multiOu=false"],
    ]);
    expect(api.post).not.toHaveBeenCalled();
  });
});

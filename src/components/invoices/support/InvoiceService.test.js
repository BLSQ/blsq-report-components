// @vitest-environment node
import { getInstance } from "d2/lib/d2";
import "../../../support/Arrays";
import Dhis2 from "../../../support/Dhis2";
import PluginRegistry from "../../core/PluginRegistry";
import InvoiceService from "./InvoiceService";

vi.mock("d2/lib/d2", () => ({ init: vi.fn(), getInstance: vi.fn(), getManifest: vi.fn() }));

const dataElement = (id, categoryOptionCombos) => ({
  id,
  name: id + " name",
  displayName: id + " display name",
  categoryCombo: { categoryOptionCombos },
});
const single = dataElement("single", [{ id: "defaultCoc", name: "default" }]);
const byAge = dataElement("byAge", [
  { id: "young", name: "< 5" },
  { id: "old", name: ">= 5" },
]);

const dataValue = (dataElement, categoryOptionCombo, orgUnit, value) => ({
  dataElement,
  categoryOptionCombo,
  orgUnit,
  period: "2016Q1",
  value,
});

// a fake dhis2 server, behind the real Dhis2 class
const get = vi.fn(async (url) => {
  const { pathname, searchParams } = new URL(url, "http://dhis2/");
  const id = pathname.split("/")[2];
  if (pathname.startsWith("/dataElements.json")) {
    return { dataElements: searchParams.get("filter").startsWith("dataElementGroups") ? [single] : [byAge] };
  }
  if (pathname === "/dataValueSets") {
    const orgUnits = searchParams.getAll("orgUnit");
    const values = [
      dataValue("single", "defaultCoc", "main", "1"),
      dataValue("single", "defaultCoc", "clinic1", "10"),
      dataValue("single", "defaultCoc", "clinic2", "20"),
    ];
    return { dataValues: values.filter((v) => orgUnits.includes(v.orgUnit)) };
  }
  if (pathname.startsWith("/organisationUnitGroupSets/")) {
    return {
      organisationUnitGroups: [
        { organisationUnits: [{ id: "unrelated" }] },
        { organisationUnits: [{ id: "main" }, { id: "clinic1" }] },
      ],
    };
  }
  if (id) {
    return { id };
  }
  if (searchParams.getAll("filter").includes("level:in:[1]")) {
    return { organisationUnits: [{ id: "country" }] };
  }
  return { organisationUnits: [{ id: "clinic1" }, { id: "clinic2" }] };
});

const mapper = {
  mapValues: (request, values) => ({
    request,
    total: values.amount("single", "2016Q1"),
    names: values.names,
  }),
};

const fetchInvoice = (invoiceType, orgUnitId = "main") =>
  new InvoiceService().fetchInvoiceData(
    new Dhis2({ disableInitialize: true }),
    orgUnitId,
    "2016Q1",
    { dataElementGroups: ["group1"], dataSets: ["ds1"], ...invoiceType },
    mapper,
  );

const ids = (orgUnits) => orgUnits.map((ou) => ou.id);

beforeEach(() => {
  PluginRegistry.register({ key: "test", extensions: {} });
  getInstance.mockResolvedValue({
    Api: { getApi: () => ({ get }) },
    system: { systemInfo: { serverDate: "2016-04-02T10:00:00.000Z" } },
  });
});

describe("fetchInvoiceData", () => {
  it("by default, invoices the org unit alone", async () => {
    const invoiceType = { code: "quantity" };
    const invoice = await fetchInvoice(invoiceType);

    expect(ids(invoice.request.orgUnits)).toEqual(["main"]);
    expect(invoice.request.orgUnit.id).toBe("main");
    expect(invoice.total).toEqual({ code: "single", name: "single display name", period: "2016Q1", value: 1 });
    expect(invoice).toMatchObject({
      invoiceType,
      period: "2016Q1",
      generatedAt: new Date("2016-04-02T10:00:00.000Z"),
    });
  });

  it("with a group, invoices its org units, and the main one only if asked", async () => {
    const without = await fetchInvoice({ organisationUnitGroup: "contracted" });
    const including = await fetchInvoice({ organisationUnitGroup: "contracted", includeMainOrgUnit: true });

    expect(ids(without.request.orgUnits)).toEqual(["clinic1", "clinic2"]);
    expect(without.request.mainOrgUnit.id).toBe("main");
    expect(without.total.value).toBe(30);
    expect(ids(including.request.orgUnits)).toEqual(["clinic1", "clinic2", "main"]);
    expect(including.total.value).toBe(31);
  });

  it("with a contract group set, invoices the org units of the same group", async () => {
    const invoice = await fetchInvoice({ contractGroupSet: "contracts" });

    expect(ids(invoice.request.orgUnits)).toEqual(["main", "clinic1"]);
    expect(invoice.total.value).toBe(11);
  });

  it("for a partner, invoices the country for its category combo", async () => {
    const invoice = await fetchInvoice({ isPartner: true }, "partner1");

    expect(invoice.request.mainOrgUnit.id).toBe("country");
    expect(invoice.request.categoryComboId).toBe("partner1");
  });

  it("lets the app choose the org units", async () => {
    const resolveOrgunits = async () => ({ mainOrgUnit: { id: "main" }, orgUnits: [{ id: "clinic2" }] });
    PluginRegistry.register({ key: "test", extensions: { "invoices.orgUnitsResolver": [{ resolveOrgunits }] } });

    expect((await fetchInvoice()).total.value).toBe(20);
  });

  it("names the data elements of the groups and the datasets, with their category options", async () => {
    expect((await fetchInvoice()).names).toMatchObject({
      single: "single display name",
      byAge: "byAge display name",
      "byAge.young": "byAge name - < 5",
      "byAge.old": "byAge name - >= 5",
    });
  });

  // known bug: named after the name of the category option, instead of its id
  it.fails("names a data element with a single category option", async () => {
    expect((await fetchInvoice()).names).toMatchObject({ "single.defaultCoc": "single name" });
  });

  // known bug: crashes
  it.fails.each(["dataElementGroups", "dataSets"])("works without %s", async (missing) => {
    expect((await fetchInvoice({ [missing]: undefined })).total.value).toBe(1);
  });
});

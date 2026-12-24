// @vitest-environment node
import searchOrgunit from "./searchOrgunit";
import Contract from "../contracts/Contract";
import PluginRegistry from "../core/PluginRegistry";

const contract = (orgUnitId, name, path, start = "2016-01-01", end = "2016-12-31") =>
  new Contract({
    id: "c-" + orgUnitId,
    orgUnit: { id: orgUnitId, name, path },
    contract_start_date: start,
    contract_end_date: end,
  });

const orgUnit = (id, name) => ({ id, name, ancestors: [{ name: "Country" }] });

const search = async ({ found = [], contracts, searchValue = "", parent }) => {
  PluginRegistry.register({
    key: "test",
    extensions: { "contracts.service": [{ findAll: async () => contracts }] },
  });
  const get = vi.fn(async (_resource, { filter }) => ({
    organisationUnits: filter
      .match(/\[(.*)\]/)[1]
      .split(",")
      .map((id) => orgUnit(id, contracts.find((c) => c.orgUnit.id === id).orgUnit.name)),
  }));
  const response = await searchOrgunit({
    searchValue,
    parent,
    period: "2016Q1",
    user: { organisationUnits: [{ id: "north" }], dataViewOrganisationUnits: [] },
    dhis2: { searchOrgunits: async () => ({ organisationUnits: found }), api: async () => ({ get }) },
  });
  return response.organisationUnits;
};

const names = (orgUnits) => orgUnits.map((o) => o.fullname);

// known bug: lodash isn't imported
describe("searchOrgunit", () => {
  it.fails("adds the contracted org units with the same name, whatever the accents and case", async () => {
    const contracts = [contract("ou2", "Hôpital B", "/north/ou2"), contract("ou3", "Clinic", "/north/ou3")];

    const orgUnits = await search({ searchValue: "HOPITAL", found: [orgUnit("ou1", "Hopital C")], contracts });

    expect(names(orgUnits)).toEqual(["Country > Hopital C", "Country > Hôpital B"]);
    expect(orgUnits.map((o) => o.activeContracts.length)).toEqual([0, 1]);
  });

  it.fails(
    "ignores the ones already found, out of the user access or parent, or not contracted for the period",
    async () => {
      const contracts = [
        contract("found", "A", "/north/zone/found"),
        contract("ok", "B", "/north/zone/ok"),
        contract("noAccess", "C", "/south/zone/noAccess"),
        contract("otherParent", "D", "/north/other/otherParent"),
        contract("expired", "E", "/north/zone/expired", "2015-01-01", "2015-12-31"),
      ];

      const orgUnits = await search({ found: [orgUnit("found", "A")], contracts, parent: "zone" });

      expect(names(orgUnits)).toEqual(["Country > A", "Country > B"]);
    },
  );
});

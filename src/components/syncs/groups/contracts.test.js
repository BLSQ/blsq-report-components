// @vitest-environment node
import { buildStats, fetchContracts, indexGroupSet } from "./contracts";
import Contract from "../../contracts/Contract";
import PluginRegistry from "../../core/PluginRegistry";

const contract = (id, orgUnitId, start, end, type = "PMA") =>
  new Contract({
    id,
    orgUnit: { id: orgUnitId, path: "/country/" + orgUnitId },
    contract_start_date: start,
    contract_end_date: end,
    contract_type: type,
  });

const active = (orgUnitId, type) => contract("c-" + orgUnitId, orgUnitId, "2016-01-01", "2016-12-31", type);
const expired = (orgUnitId, type) => contract("old-" + orgUnitId, orgUnitId, "2015-01-01", "2015-12-31", type);

// members: org unit ids by group name
const sync = async (contracts, members = {}) => {
  const group = (name, code) => ({
    id: name,
    name,
    code,
    organisationUnits: (members[name] || []).map((id) => ({ id })),
  });
  const api = {
    get: async () => ({
      organisationUnitGroupSets: [
        // found through its name: no code
        { id: "gs1", name: "Contracts", organisationUnitGroups: [group("Contracted"), group("Non contracted")] },
        {
          id: "gs2",
          code: "CONTRACT_TYPE",
          name: "Type",
          organisationUnitGroups: [group("Pma", "PMA"), group("Pca", "PCA")],
        },
      ],
    }),
  };
  PluginRegistry.register({
    key: "test",
    extensions: {
      "core.dhis2": [{ api: async () => api }],
      "contracts.service": [
        {
          findAll: async () => contracts,
          contractFields: () => [{ code: "contract_type", optionSet: { options: [{ code: "PMA" }, { code: "PCA" }] } }],
        },
      ],
    },
  });
  const groupSetIndex = await indexGroupSet();
  const results = await fetchContracts(groupSetIndex, "2016Q1");
  return { results, stats: buildStats(results, groupSetIndex) };
};

const actions = (result) => result.actions.map((a) => `${a.kind} ${a.group.name}`).sort();

describe("group synchronization", () => {
  it("adds a contracted org unit to its groups", async () => {
    const { results } = await sync([active("ou1")]);

    expect(actions(results[0])).toEqual(["add Contracted", "add Pma"]);
    expect(results[0]).toMatchObject({ contractedForPeriod: true, synchronized: false, warnings: [] });
    expect(results[0].proposedChanges).toEqual(["add Contracted", "add Pma"]);
  });

  it("moves an org unit out of the groups it no longer belongs to", async () => {
    const { results } = await sync([active("ou1", "PCA")], { "Non contracted": ["ou1"], Pma: ["ou1"] });

    expect(actions(results[0])).toEqual(["add Contracted", "add Pca", "remove Non contracted", "remove Pma"]);
  });

  it("changes nothing when the groups are already right", async () => {
    const { results } = await sync([active("ou1")], { Contracted: ["ou1"], Pma: ["ou1"] });

    expect(actions(results[0])).toEqual(["keep Contracted", "keep Pma"]);
    expect(results[0]).toMatchObject({ synchronized: true, synchronizedStatus: "synchronized" });
  });

  it("marks as non contracted when the contract is expired, keeping the groups of the last contract", async () => {
    const older = contract("older", "ou1", "2014-01-01", "2014-12-31", "PCA");
    const { results } = await sync([expired("ou1", "PMA"), older], { Contracted: ["ou1"] });

    expect(results[0].contractForPeriod.id).toBe("old-ou1");
    expect(results[0].contractedForPeriod).toBe(false);
    expect(actions(results[0])).toEqual(["add Non contracted", "add Pma", "remove Contracted"]);
  });

  it("only warns when several contracts match the period", async () => {
    const { results } = await sync([active("ou1"), contract("c2", "ou1", "2016-03-01", "2016-12-31", "PCA")]);

    expect(results[0].warnings).toEqual(["2 contracts for the period"]);
    expect(results[0].actions).toEqual([]);
  });

  it("sorts by path and counts the actions per group", async () => {
    const { results, stats } = await sync([active("ou2"), active("ou1"), active("ou3")], { Contracted: ["ou1"] });

    expect(results.map((r) => r.orgUnit.id)).toEqual(["ou1", "ou2", "ou3"]);
    expect(stats.map(({ group, stats }) => [group.name, stats])).toEqual([
      ["Contracted", { keep: 1, add: 2 }],
      ["Pma", { add: 3 }],
    ]);
  });
});

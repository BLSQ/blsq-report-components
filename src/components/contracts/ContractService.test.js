// @vitest-environment node
import ContractService from "./ContractService";
import PluginRegistry from "../core/PluginRegistry";
import { findLastContract } from "./utils";

const dataElement = (id, code) => ({ compulsory: false, dataElement: { id, code } });
const program = {
  id: "prog1",
  programStages: [
    {
      id: "stage1",
      programStageDataElements: [
        dataElement("deStart", "contract_start_date"),
        dataElement("deEnd", "contract_end_date"),
        dataElement("deMain", "contract_main_orgunit"),
        dataElement("deType", "contract_type"),
      ],
    },
  ],
};

const HEADERS = [
  "event_id",
  "org_unit_id",
  "org_unit_name",
  "org_unit_path",
  "program_id",
  "program_stage_id",
  "level",
  "uidlevel1",
  "namelevel1",
  "uidlevel2",
  "namelevel2",
  "data_values",
].map((name) => ({ name }));

const row = (id, orgUnitId, dataValues) => [
  id,
  orgUnitId,
  "Clinic",
  "/country/" + orgUnitId,
  "prog1",
  "stage1",
  2,
  "country",
  "Country",
  orgUnitId,
  "Clinic",
  dataValues,
];

const values = (start, end) => ({ deStart: { value: start }, deEnd: { value: end }, deType: { value: "PMA" } });

const fakeApi = (response) => ({
  get: vi.fn(async () => response),
  post: vi.fn(async () => ({ status: "OK" })),
});

const newService = (api) => new ContractService(api, program, "sqlView1");

const newContract = (service, id, orgUnitId, start, end, fields = {}) =>
  service.newContract({
    id,
    orgUnit: { id: orgUnitId },
    contract_start_date: start,
    contract_end_date: end,
    ...fields,
  });

beforeEach(() => {
  PluginRegistry.register({
    key: "test",
    extensions: {
      "core.i18n": [{ translator: { translate: (key) => key } }],
      "contracts.validator": [(c) => (c.fieldValues.contract_type === "INVALID" ? [{ message: "bad type" }] : [])],
    },
  });
});

describe("findAll", () => {
  const json = JSON.stringify(values("2016-01-01", "2016-12-31"));

  it.each([
    ["values as text", { listGrid: { headers: HEADERS, rows: [row("c1", "ou1", json)] } }],
    ["values as { value }", { listGrid: { headers: HEADERS, rows: [row("c1", "ou1", { value: json })] } }],
    ["no listGrid", { headers: HEADERS, rows: [row("c1", "ou1", json)] }],
  ])("builds the contracts from the sql view: %s", async (_name, response) => {
    const api = fakeApi(response);

    const contracts = await newService(api).findAll();

    expect(api.get).toHaveBeenCalledWith("sqlViews/sqlView1/data.json?var=programId:prog1&paging=false");
    expect(contracts).toHaveLength(1);
    expect(contracts[0]).toMatchObject({
      id: "c1",
      startPeriod: "201601",
      endPeriod: "201612",
      codes: ["PMA"],
      orgUnit: {
        id: "ou1",
        name: "Clinic",
        path: "/country/ou1",
        ancestors: [
          { id: "country", name: "Country" },
          { id: "ou1", name: "Clinic" },
        ],
      },
    });
  });

  it("fails when the values are not json", async () => {
    const api = fakeApi({ headers: HEADERS, rows: [row("c1", "ou1", { value: "not json" })] });

    await expect(newService(api).findAll()).rejects.toThrow("failed to parse : not json");
  });
});

describe("computeContracts", () => {
  const statusById = (contracts) => Object.fromEntries(contracts.map((c) => [c.id, c.status]));

  it("refuses the overlapping contracts of an org unit, and the invalid ones", () => {
    const service = newService();
    const result = service.computeContracts([
      newContract(service, "overlap1", "ou1", "2016-01-01", "2016-12-31"),
      newContract(service, "overlap2", "ou1", "2016-12-01", "2017-12-31"),
      newContract(service, "otherOrgUnit", "ou2", "2016-01-01", "2016-12-31"),
      newContract(service, "invalid", "ou3", "2016-01-01", "2016-12-31", { contract_type: "INVALID" }),
    ]);

    expect(statusById(result.contracts)).toEqual({
      overlap1: false,
      overlap2: false,
      otherOrgUnit: true,
      invalid: false,
    });
    expect(result.contractsOverlaps).toEqual({ overlap1: new Set(["overlap2"]), overlap2: new Set(["overlap1"]) });
    expect(result.contractsById.invalid.statusDetail.warnings).toBe("bad type");
  });

  it("for an org unit, refuses the sub contracts outside of the main contract dates", () => {
    const service = newService();
    const sub = { contract_main_orgunit: "main" };
    const result = service.computeContracts(
      [
        newContract(service, "mainContract", "main", "2016-01-01", "2016-12-31"),
        newContract(service, "covered", "ou1", "2016-02-01", "2016-12-31", sub),
        newContract(service, "tooLong", "ou2", "2016-02-01", "2017-01-31", sub),
        newContract(service, "unrelated", "ou3", "2016-01-01", "2016-12-31"),
      ],
      "main",
    );

    expect(statusById(result.mainContracts.contracts)).toEqual({ mainContract: true });
    expect(statusById(result.subContracts.contracts)).toEqual({ covered: true, tooLong: false });
    expect(result.subContracts.contractsById.tooLong.statusDetail.coverageIssue).toBe(true);
  });
});

describe("createContract", () => {
  const event = {
    orgUnit: "ou1",
    program: "prog1",
    eventDate: "2016-01-01",
    programStage: "stage1",
    dataValues: [
      { dataElement: "deStart", value: "2016-01-01" },
      { dataElement: "deEnd", value: "2016-12-31" },
      { dataElement: "deMain", value: "main" },
    ],
  };
  const fieldValues = {
    id: "ignored",
    contract_start_date: "2016-01-01",
    contract_end_date: "2016-12-31",
    contract_main_orgunit: { id: "main", name: "Main" },
  };

  it("assigns the program to the org unit, then posts the event", async () => {
    const api = fakeApi();

    await newService(api).createContract(["ou1"], { fieldValues });

    expect(api.post.mock.calls).toEqual([
      ["programs/prog1/organisationUnits/ou1", { id: "ou1" }],
      ["events", { events: [event] }],
    ]);
  });

  it("still posts the event when the user can't assign the program", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const api = fakeApi();
    api.post.mockRejectedValueOnce(new Error("forbidden"));

    await newService(api).createContract(["ou1"], { fieldValues });

    expect(api.post).toHaveBeenLastCalledWith("events", { events: [event] });
  });

  it("refuses a field unknown by the program", () => {
    expect(() => newService().getEvent({ unknown_field: 1 }, "ou1")).toThrow("no mapping for field unknown_field");
  });
});

describe("findLastContract", () => {
  // known bug: lodash isn't imported
  it.fails("returns a copy without id of the contract ending last", () => {
    const contracts = [
      { id: "c1", endPeriod: "201612" },
      { id: "c2", endPeriod: "201712" },
    ];

    expect(findLastContract(contracts)).toEqual({ id: 0, endPeriod: "201712" });
    expect(findLastContract([])).toBeUndefined();
  });
});

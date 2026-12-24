import { toCompleteness, buildStatsByZone } from "./calculations";

const dataSets = [
  { id: "dsMonthly", periodType: "Monthly" },
  { id: "dsQuarterly", periodType: "Quarterly" },
];

const newContract = (orgUnitId) => ({
  orgUnit: { id: orgUnitId, ancestors: [{ id: "country" }, { id: "province" }, { id: "zone" }] },
});

const registration = (organisationUnit, dataSet, period) => ({
  organisationUnit,
  dataSet,
  period,
  storedBy: "user-" + period,
  date: "date-" + period,
});

// one data entry in 2016Q1, on a monthly and a quarterly dataset: 3 + 1 expected registrations
const DataEntries = {
  getExpectedDataEntries: () => [
    {
      period: "2016Q1",
      dataEntryType: { code: "quantity", name: "Quantity", dataSetIds: ["dsMonthly", "dsQuarterly"] },
    },
  ],
};

const completeness = (contracts, registrations) =>
  toCompleteness(contracts, registrations, DataEntries, "2016Q1", "", dataSets);

const allRegistrations = (orgUnitId) => [
  registration(orgUnitId, "dsMonthly", "201601"),
  registration(orgUnitId, "dsMonthly", "201602"),
  registration(orgUnitId, "dsMonthly", "201603"),
  registration(orgUnitId, "dsQuarterly", "2016Q1"),
];

describe("toCompleteness", () => {
  it("is complete when every period of every dataset is registered", () => {
    const { results } = completeness([newContract("ou1")], allRegistrations("ou1"));

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      expectedCount: 4,
      completedCount: 4,
      completionRatio: "100.00",
      status: "complete",
      "2016Q1-Quantity-completed": 1,
      "2016Q1-Quantity-expected": 1,
    });
    expect(results[0].expectedDataEntries[0]).toMatchObject({ expectedCount: 4, completedCount: 4, completed: true });
  });

  it("is incomplete when some periods are missing, ignoring other org units, datasets and periods", () => {
    const { results } = completeness(
      [newContract("ou1")],
      [
        registration("ou1", "dsMonthly", "201601"),
        registration("ou2", "dsMonthly", "201602"),
        registration("ou1", "dsOther", "201603"),
        registration("ou1", "dsMonthly", "201604"),
      ],
    );

    expect(results[0]).toMatchObject({
      expectedCount: 4,
      completedCount: 1,
      completionRatio: "25.00",
      status: "incomplete",
      "2016Q1-Quantity-completed": 0,
      "2016Q1-Quantity-users": "user-201601",
      "2016Q1-Quantity-dates": "date-201601",
    });
    expect(results[0].expectedDataEntries[0].completed).toBe(false);
  });
});

describe("buildStatsByZone", () => {
  it("sums the completed and expected data entries of the zone", () => {
    const { results, distinctDataEntries } = completeness(
      [newContract("ou1"), newContract("ou2")],
      allRegistrations("ou1"),
    );

    expect(buildStatsByZone(results, distinctDataEntries)).toEqual([
      {
        orgUnit: { id: "zone" },
        ancestor: { id: "province" },
        "2016Q1-Quantity-completed": 1,
        "2016Q1-Quantity-expected": 2,
        "2016Q1-Quantity-ratio": "50.00",
      },
    ]);
  });
});

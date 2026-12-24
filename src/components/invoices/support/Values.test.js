import Values from "./Values";

const values = new Values(
  {
    dataValues: [
      {
        dataElement: "de",
        categoryOptionCombo: "coc",
        period: "2016Q1",
        value: "5",
        orgUnit: "orgunit1"
      },
      {
        dataElement: "de",
        categoryOptionCombo: "coc2",
        period: "2016Q1",
        value: "10",
        orgUnit: "orgunit1"
      },
      {
        dataElement: "de",
        categoryOptionCombo: "coc",
        period: "2016Q1",
        value: "10",
        orgUnit: "orgunit2"
      },
      {
        dataElement: "de",
        categoryOptionCombo: "coc2",
        period: "2016Q1",
        value: "20",
        orgUnit: "orgunit2"
      }
    ]
  },
  {
    de: "Vaccination",
    "de.coc": "Vaccination - under 5 year"
  }
);

const noValueAmounts = new Values(
  { dataValues: undefined },
  {
    de: "Vaccination",
    "de.coc": "Vaccination - under 5 year"
  }
);

it("allows null code", () => {
  expect(values.amountByOrgUnit(undefined, "orgunit1", "2016Q1")).toEqual({
    code: undefined,
    name: "",
    period: "2016Q1",
    value: " "
  });
});

it("allows null code", () => {
  expect(values.amount(undefined, "2016Q1")).toEqual({
    code: undefined,
    name: "",
    period: "2016Q1",
    value: " "
  });
});

it("handle data element (sum all coc)", () => {
  expect(values.amountByOrgUnit("de", "orgunit1", "2016Q1")).toEqual({
    code: "de",
    name: "Vaccination",
    period: "2016Q1",
    value: 5 + 10
  });
  expect(values.amountByOrgUnit("de", "orgunit2", "2016Q1")).toEqual({
    code: "de",
    name: "Vaccination",
    period: "2016Q1",
    value: 10 + 20
  });
});

it("handle data element with a coc", () => {
  expect(values.amountByOrgUnit("de.coc", "orgunit1", "2016Q1")).toEqual({
    code: "de.coc",
    name: "Vaccination - under 5 year",
    period: "2016Q1",
    value: 5
  });
  expect(values.amountByOrgUnit("de.coc", "orgunit2", "2016Q1")).toEqual({
    code: "de.coc",
    name: "Vaccination - under 5 year",
    period: "2016Q1",
    value: 10
  });
});

it("handle no values and empty values", () => {
  expect(
    noValueAmounts.amountByOrgUnit("de.coc", "orgunit1", "2016Q1")
  ).toEqual({
    code: "de.coc",
    name: "Vaccination - under 5 year",
    period: "2016Q1",
    value: undefined
  });
  expect(values.amountByOrgUnit("de.coc", "orgunit5", "2016Q1")).toEqual({
    code: "de.coc",
    name: "Vaccination - under 5 year",
    period: "2016Q1",
    value: " "
  });
});

it("gives the first value as text", () => {
  const texts = new Values(
    { dataValues: [{ dataElement: "comment", period: "2016Q1", value: "to check", orgUnit: "orgunit1" }] },
    { comment: "Comment" }
  );

  expect(texts.textByOrgUnit("comment", "orgunit1", "2016Q1")).toEqual({
    code: "comment",
    name: "Comment",
    period: "2016Q1",
    value: "to check"
  });
  expect(texts.textByOrgUnit("comment", "orgunit2", "2016Q1").value).toBeUndefined();
});

it("assigns the amounts of the formulas, for all the org units or one of them", () => {
  const formulas = { quantity: { de_id: "de" }, under5: { de_id: "de.coc" } };
  const amounts = total => [total.quantity.value, total.under5.value];

  expect(amounts(values.assignFormulaAmounts({}, formulas, "2016Q1"))).toEqual([45, 15]);
  expect(amounts(values.assignFormulaAmountsOrgUnit({}, formulas, "2016Q1", undefined, "orgunit1"))).toEqual([15, 5]);
});

it("computes the percentage of data elements used by the invoice", () => {
  const used = new Values({ dataValues: [] }, { de1: "1", de2: "2", de3: "3", de4: "4" });
  used.amount("de1", "2016Q1");
  used.amount("de1", "2016Q2");

  expect(used.usedDataElementsRatio()).toBe(25);
  expect(new Values({ dataValues: [] }, {}).usedDataElementsRatio()).toBe(0);
});

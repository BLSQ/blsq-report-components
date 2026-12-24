// @vitest-environment node
import Contract from "./Contract";

const contract = (id, start, end, fields = {}) =>
  new Contract({ id, orgUnit: { id: "ou1" }, contract_start_date: start, contract_end_date: end, ...fields });

describe("Contract", () => {
  it("exposes the periods, and the other fields as codes", () => {
    const c = contract("c1", "2016-01-01", "2016-12-31", { contract_type: "PMA" });

    expect(c).toMatchObject({
      startPeriod: "201601",
      endPeriod: "201612",
      codes: ["PMA"],
      orgUnit: { codes: ["PMA"] },
    });
  });

  it.each([
    ["2016Q1", false, "before the start"],
    ["2016Q2", true, "partially covered at the start"],
    ["201607", true, "inside"],
    ["2016Q4", true, "partially covered at the end"],
    ["201611", false, "after the end"],
    ["2016", true, "the year around"],
  ])("from 2016-06 to 2016-10, matchPeriod(%s) is %s: %s", (period, expected) => {
    expect(contract("c1", "2016-06-01", "2016-10-31").matchPeriod(period)).toBe(expected);
  });

  it("without end date, matches every period after the start", () => {
    const openEnded = contract("c1", "2016-06-01", undefined);

    expect(openEnded.matchPeriod("2030Q1")).toBe(true);
    expect(openEnded.matchPeriod("2016Q1")).toBe(false);
  });

  it.each([
    ["2016-10-01", "2016-12-31", true, "sharing one month"],
    ["2016-11-01", "2016-12-31", false, "starting the month after"],
    ["2016-01-01", "2016-05-31", false, "ending the month before"],
    ["2016-01-01", "2016-12-31", true, "containing it"],
  ])("from 2016-06 to 2016-10, overlaps %s..%s: %s, %s", (start, end, expected) => {
    const c1 = contract("c1", "2016-06-01", "2016-10-31");
    const c2 = contract("c2", start, end);

    expect(c1.overlaps(c2)).toBe(expected);
    expect(c2.overlaps(c1)).toBe(expected);
  });

  it("does not overlap itself", () => {
    const c = contract("c1", "2016-06-01", "2016-10-31");

    expect(c.overlaps(c)).toBe(false);
  });

  // known bug: matchPeriod handles a missing end date, overlaps doesn't
  it.fails("without end date, overlaps the later contracts", () => {
    const openEnded = contract("c1", "2016-06-01", undefined);

    expect(openEnded.overlaps(contract("c2", "2017-01-01", "2017-12-31"))).toBe(true);
  });
});

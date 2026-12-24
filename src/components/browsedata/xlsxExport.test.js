import { read, utils, write } from "xlsx";
import { toWorkbook } from "./xlsxExport";

describe("toWorkbook", () => {
  it("writes the header and the rows in the Data sheet, and leaves missing values empty", () => {
    const xlsdata = {
      columns: ["Org Unit id", "Province", "District", "Org Unit", "Consultations", "Accouchements"],
      data: [
        ["ou1", "Gitega", "", "CDS Bukirasazi", "12", undefined],
        ["ou2", "Ngozi", "Kiremba", "CDS Marangara", undefined, "3.5"],
      ],
    };

    const file = write(toWorkbook(xlsdata), { type: "buffer", bookType: "xlsx" });
    const workbook = read(file, { type: "buffer" });

    expect(workbook.SheetNames).toEqual(["Data"]);
    expect(utils.sheet_to_json(workbook.Sheets.Data, { header: 1, defval: null })).toEqual([
      ["Org Unit id", "Province", "District", "Org Unit", "Consultations", "Accouchements"],
      ["ou1", "Gitega", "", "CDS Bukirasazi", "12", null],
      ["ou2", "Ngozi", "Kiremba", "CDS Marangara", null, "3.5"],
    ]);
  });
});

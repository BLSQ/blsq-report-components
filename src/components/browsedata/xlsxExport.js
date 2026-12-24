import { utils, writeFile } from "xlsx";

export const toWorkbook = ({ columns, data }) => {
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, utils.aoa_to_sheet([columns, ...data]), "Data");
  return workbook;
};

export const downloadXlsx = (xlsdata, filename) => {
  writeFile(toWorkbook(xlsdata), `${filename}.xlsx`, { bookSST: true });
};

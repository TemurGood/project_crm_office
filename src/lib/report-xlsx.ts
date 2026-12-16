import ExcelJS from "exceljs";

import { dayRows, summaryRows, type DaySlice, type SpentWords } from "@/lib/report";

export type ReportLabels = {
  summarySheet: string;
  daysSheet: string;
  employee: string;
  days: string;
  lateCount: string;
  officeHours: string;
  outsideHours: string;
  date: string;
  arrived: string;
  left: string;
  lateMinutes: string;
  words: SpentWords;
};

export async function buildReportFile(
  people: { id: string; name: string }[],
  slices: DaySlice[],
  labels: ReportLabels,
) {
  const workbook = new ExcelJS.Workbook();
  const summary = workbook.addWorksheet(labels.summarySheet);
  const days = workbook.addWorksheet(labels.daysSheet);

  summary.addRow([labels.employee, labels.days, labels.lateCount, labels.officeHours, labels.outsideHours]);
  for (const row of summaryRows(people, slices, labels.words)) {
    summary.addRow([row.employeeName, row.days, row.lateDays, row.office, row.outside]);
  }

  days.addRow([
    labels.date,
    labels.employee,
    labels.arrived,
    labels.left,
    labels.lateMinutes,
    labels.officeHours,
    labels.outsideHours,
  ]);
  for (const row of dayRows(slices, labels.words)) {
    days.addRow([row.workDate, row.employeeName, row.arrived, row.left, row.lateMinutes, row.office, row.outside]);
  }

  for (const sheet of [summary, days]) {
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.columns.forEach((column) => {
      column.width = 24;
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

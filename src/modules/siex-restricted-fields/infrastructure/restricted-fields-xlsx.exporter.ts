import ExcelJS from 'exceljs';
import type { RestrictedFieldExport } from '../application';

export class RestrictedFieldsXlsxExporter {
  async create(fields: readonly RestrictedFieldExport[]): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const usedNames = new Set<string>();

    for (const field of fields) {
      const worksheetName = uniqueWorksheetName(field.descripcion, usedNames);
      const worksheet = workbook.addWorksheet(worksheetName);
      worksheet.columns = [
        { header: 'empiezaCon', key: 'empiezaCon', width: 30 },
        { header: 'terminaCon', key: 'terminaCon', width: 30 },
        { header: 'contiene', key: 'contiene', width: 30 },
        { header: 'igualA', key: 'igualA', width: 30 },
      ];
      const maxRows = Math.max(
        field.restricciones.empiezaCon.palabras.length,
        field.restricciones.terminaCon.palabras.length,
        field.restricciones.contiene.palabras.length,
        field.restricciones.igualA.palabras.length,
        1,
      );

      for (let index = 0; index < maxRows; index += 1) {
        worksheet.addRow({
          empiezaCon: field.restricciones.empiezaCon.palabras[index] ?? '',
          terminaCon: field.restricciones.terminaCon.palabras[index] ?? '',
          contiene: field.restricciones.contiene.palabras[index] ?? '',
          igualA: field.restricciones.igualA.palabras[index] ?? '',
        });
      }
    }

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }
}

function uniqueWorksheetName(description: string, usedNames: Set<string>): string {
  const base = description.replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 31) || 'Campo';
  let name = base;
  let suffix = 1;
  while (usedNames.has(name)) {
    const suffixText = `-${suffix}`;
    name = `${base.slice(0, 31 - suffixText.length)}${suffixText}`;
    suffix += 1;
  }
  usedNames.add(name);
  return name;
}

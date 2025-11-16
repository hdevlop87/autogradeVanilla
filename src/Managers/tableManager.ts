// Managers/tableManager.ts (same as before, no changes needed)

import type { StudentJSON, SubjectData, Template } from "../types";

export class TableManager {
  private gradesTableBody: HTMLElement | null;
  private currentTemplate: Template | null = null;

  constructor() {
    this.gradesTableBody = document.getElementById('gradesTableBody');
  }

  setTemplate(template: Template | null): void {
    this.currentTemplate = template;
  }

  updateTable(data: StudentJSON | null) {
    if (this.gradesTableBody && this.currentTemplate) {
      this.gradesTableBody.innerHTML = this.buildTableHTML(data);
    }
  }

  updateTableWithSummary(data: StudentJSON | null, statistics: {
    totalComponents;
    completedComponents;
    averageGrade;
  }) {
    if (this.gradesTableBody && this.currentTemplate) {
      const tableHTML = this.buildTableHTML(data);
      const summaryHTML = this.buildSummaryRow(statistics);
      this.gradesTableBody.innerHTML = tableHTML + summaryHTML;
    }
  }

  initializeEmptyTable() {
    this.updateTable(null);
  }

  clearTable() {
    if (this.gradesTableBody) {
      this.gradesTableBody.innerHTML = '';
    }
  }

  buildSummaryRow(statistics: {
    totalComponents;
    completedComponents;
    averageGrade;
  }): string {
    const avgDisplay = statistics.averageGrade !== null
      ? statistics.averageGrade.toFixed(2)
      : '-';

    return `
      <tr class="bg-blue-50 font-bold">
        <td colspan="2" class="border border-gray-900 p-2.5 text-center">
          المعدل العام
        </td>
        <td class="border border-gray-900 p-2.5 text-center text-blue-800">
          ${avgDisplay}
        </td>
        <td class="border border-gray-900 p-2.5 text-center text-sm text-gray-600">
          ${statistics.completedComponents}/${statistics.totalComponents} مكتمل
        </td>
      </tr>
    `;
  }

  validateTableData(studentData: StudentJSON | null): string[] {
    const errors: string[] = [];
    if (!studentData || !this.currentTemplate) return errors;

    this.currentTemplate.structure.forEach((unit) => {
      const subjectData = this.findSubjectData(studentData, unit.unit);

      if (subjectData) {
        subjectData.components.forEach((comp) => {
          let isValid = unit.components.includes(comp?.name);
          
          if (!isValid) {
            isValid = unit.components.some(templateComp => 
              this.currentTemplate?.componentVariations[templateComp]?.includes(comp.name)
            );
          }

          if (!isValid) {
            errors.push(`مكون غير معروف "${comp.name}" في وحدة "${unit.unit}"`);
          }
        });
      }
    });

    return errors;
  }

  private buildTableHTML(studentData: StudentJSON | null = null): string {
    if (!this.currentTemplate) return '';
    
    return this.currentTemplate.structure.map((unit) =>
      this.buildUnitRows(unit, studentData)
    ).join('');
  }

  private buildUnitRows(unit, studentData: StudentJSON | null): string {
    const subjectData = this.findSubjectData(studentData, unit.unit);
    const rowspan = unit.components.length;
    const isFrench = unit.unit.includes('الفرنسية');

    return unit.components.map((componentName, index) =>
      this.buildComponentRow(
        unit.unit,
        componentName,
        subjectData,
        index === 0,
        rowspan,
        isFrench
      )
    ).join('');
  }

  private buildComponentRow(
    unitName: string,
    componentName: string,
    subjectData,
    isFirstRow: boolean,
    rowspan,
    isFrench: boolean
  ): string {
    const { value: gradeValue, className: gradeClass } = this.getGradeDisplay(subjectData, componentName);
    const componentClass = isFrench ? 'dir-ltr text-center' : '';

    return `
      <tr>
        ${isFirstRow ? this.buildUnitCell(unitName, rowspan) : ''}
        ${this.buildComponentCell(componentName, componentClass)}
        ${this.buildGradeCell(gradeValue, gradeClass)}
        ${isFirstRow ? this.buildNotesCell(rowspan) : ''}
      </tr>
    `;
  }

  private buildUnitCell(unitName: string, rowspan): string {
    return `
      <td class="border border-gray-900 p-2.5 text-center align-middle bg-gray-50 font-bold"
          rowspan="${rowspan}">
        ${unitName}
      </td>
    `;
  }

  private buildComponentCell(componentName: string, additionalClass = ''): string {
    return `
      <td class="border border-gray-900 p-2.5 text-center align-middle text-sm ${additionalClass}">
        ${componentName}
      </td>
    `;
  }

  private buildGradeCell(gradeValue: string, gradeClass: string): string {
    return `
      <td class="border border-gray-900 p-2.5 text-center align-middle text-sm ${gradeClass}">
        ${gradeValue}
      </td>
    `;
  }

  private buildNotesCell(rowspan): string {
    return `
      <td class="border border-gray-900 p-2.5 text-center align-middle text-sm"
          rowspan="${rowspan}">
      </td>
    `;
  }

  private findSubjectData(studentData: StudentJSON | null, unitName: string) {
    if (!studentData?.subjects) return null;
    return studentData.subjects.find(s => s.unit === unitName) || null;
  }

  private getGradeDisplay(subjectData, componentName) {
    if (!subjectData?.components) {
      return {
        value: '<span class="text-gray-400 italic">-</span>',
        className: ''
      };
    }

    let component: any = subjectData.components.find(c => c.name === componentName);

    if (!component && this.currentTemplate?.componentVariations[componentName]) {
      const variations = this.currentTemplate.componentVariations[componentName];
      component = subjectData.components.find(c => variations.includes(c.name));
    }

    if (component?.point !== undefined && component.point !== null) {
      return {
        value: String(component.point),
        className: 'font-bold text-blue-800'
      };
    }

    return {
      value: '<span class="text-gray-400 italic">-</span>',
      className: ''
    };
  }
}
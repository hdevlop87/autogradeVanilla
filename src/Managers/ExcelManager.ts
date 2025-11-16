// excelManager.ts

import * as XLSX from 'xlsx';
import type { ExcelComponent, ParsedExcelData, StudentInfo } from '../types';
import { SUBJECT_TO_UNIT } from '../config';

interface DetectedStructure {
  subjectRow: number;
  classRow: number;
  codesRow: number;
  namesRows: number[];
  headerRow: number;
  dataStartRow: number;
  studentIdCol: number;
  studentCodeCol: number;
  studentNameCol: number;
  birthDateCol: number;
}

export class ExcelManager {

  private readonly KEYWORDS = {
    SUBJECT: ['المادة', 'مادة'],
    CLASS: ['القسم', 'قسم', 'الفئة', 'الصف'],
    ID: ['ID', 'id'],
    STUDENT_CODE: ['رقم التلميذ', 'رقم', 'Code'],
    STUDENT_NAME: ['إسم التلميذ', 'الإسم', 'اسم', 'Name'],
    BIRTH_DATE: ['تاريخ الإزدياد', 'تاريخ', 'Date'],
    GRADE: ['النقطة', 'نقطة', 'Note'],
    ABSENCE: ['التغيب', 'الغياب']
  };

  private readonly SUBJECT_VARIATIONS: Record<string, string> = {
    'المعلوميات': 'المعلوميات و الروبوتيك',
    'الروبوتيك': 'المعلوميات و الروبوتيك',
  };

  public async parseMultipleFiles(files: FileList): Promise<ParsedExcelData[]> {
    const promises = Array.from(files).map(file =>
      new Promise<ParsedExcelData | null>(resolve => {
        const reader = new FileReader();
        reader.onload = e => {
          const data = e.target?.result as string;
          const parsed = this.parseExcelFile(file, data);
          resolve(parsed);
        };
        reader.onerror = () => {
          console.error(`Failed to read: ${file.name}`);
          resolve(null);
        };
        reader.readAsBinaryString(file);
      })
    );
    const results = await Promise.all(promises);
    return results.filter(data => data !== null) as ParsedExcelData[];
  }

  public getFileInfo(file: File) {
    return {
      name: file.name,
      size: `${(file.size / 1024).toFixed(2)} KB`,
      type: file.type
    };
  }

  private parseExcelFile(file: File, data: string) {
    try {
      const workbook = XLSX.read(data, { type: 'binary' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData: any[][] = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: null,
        raw: false
      });

      const structure = this.detectStructure(jsonData);

      if (!structure) {
        console.error(`Could not detect structure in: ${file.name}`);
        return null;
      }

      const { subjectName, className } = this.extractMetadata(jsonData, structure);

      if (!subjectName) {
        console.warn(`Subject not found in: ${file.name}`);
        return null;
      }

      const components = this.extractComponents(jsonData, structure);

      if (components.length === 0) {
        console.warn(`No valid components found in: ${file.name}`);
        return null;
      }

      const students = this.extractStudents(jsonData, structure, components, className);

      return {
        subject: subjectName,
        unit: SUBJECT_TO_UNIT[subjectName] || subjectName,
        components,
        students,
        metadata: {
          fileName: file.name,
          className,
          totalStudents: students.size
        }
      };
    } catch (error) {
      console.error(`Error parsing ${file.name}:`, error);
      return null;
    }
  }

  private detectStructure(jsonData: any[][]): DetectedStructure | null {
    const maxSearchRows = Math.min(30, jsonData.length);
    let structure: Partial<DetectedStructure> = {};

    for (let i = 0; i < maxSearchRows; i++) {
      const row = jsonData[i] || [];
      const rowStr = row.join(' ');

      if (this.containsAnyKeyword(rowStr, this.KEYWORDS.SUBJECT)) {
        structure.subjectRow = i;
      }

      if (this.containsAnyKeyword(rowStr, this.KEYWORDS.CLASS)) {
        structure.classRow = i;
      }
    }

    let headerRow = -1;
    for (let i = 0; i < maxSearchRows; i++) {
      const row = jsonData[i] || [];
      const rowStr = row.join(' ');

      if (this.containsAnyKeyword(rowStr, this.KEYWORDS.ID) &&
        this.containsAnyKeyword(rowStr, this.KEYWORDS.STUDENT_NAME)) {
        headerRow = i;
        break;
      }
    }

    let bestRow = -1;
    let maxCodes = 0;
    for (let i = 0; i < maxSearchRows; i++) {
      const row = jsonData[i] || [];
      const codeCount = row.filter(cell =>
        cell && typeof cell === 'string' && this.isComponentCode(cell)
      ).length;

      if (codeCount > 0) {
        if (codeCount > maxCodes) {
          maxCodes = codeCount;
          bestRow = i;
        }
        else if (codeCount === maxCodes && headerRow >= 0) {
          const currentDistance = Math.abs(i - headerRow);
          const bestDistance = Math.abs(bestRow - headerRow);
          if (currentDistance < bestDistance) {
            bestRow = i;
          }
        }
      }
    }

    if (bestRow === -1 || maxCodes === 0) {
      console.error('Could not find component codes row');
      return null;
    }

    structure.codesRow = bestRow;
    structure.namesRows = [];
    const codesRow = structure.codesRow;

    if (codesRow > 0) {
      const prevRow = jsonData[codesRow - 1] || [];
      if (this.hasComponentNames(prevRow)) {
        structure.namesRows.push(codesRow - 1);
      }
    }

    if (codesRow < jsonData.length - 1) {
      const nextRow = jsonData[codesRow + 1] || [];
      if (this.hasComponentNames(nextRow)) {
        structure.namesRows.push(codesRow + 1);
      }
    }

    for (let i = codesRow - 2; i <= codesRow + 2; i++) {
      if (i < 0 || i >= jsonData.length) continue;
      const row = jsonData[i] || [];
      const rowStr = row.join(' ');

      if (this.containsAnyKeyword(rowStr, this.KEYWORDS.ID) &&
        this.containsAnyKeyword(rowStr, this.KEYWORDS.STUDENT_NAME)) {
        structure.headerRow = i;

        structure.studentIdCol = this.findColumnIndex(row, this.KEYWORDS.ID);
        structure.studentCodeCol = this.findColumnIndex(row, this.KEYWORDS.STUDENT_CODE);
        structure.studentNameCol = this.findColumnIndex(row, this.KEYWORDS.STUDENT_NAME);
        structure.birthDateCol = this.findColumnIndex(row, this.KEYWORDS.BIRTH_DATE);
        break;
      }
    }

    if (structure.headerRow === undefined) {
      console.error('Could not find header row');
      return null;
    }

    let dataStartRow = structure.headerRow + 1;

    while (dataStartRow < jsonData.length) {
      const row = jsonData[dataStartRow] || [];
      const rowStr = row.join(' ');

      if (this.containsAnyKeyword(rowStr, this.KEYWORDS.GRADE) ||
        this.containsAnyKeyword(rowStr, this.KEYWORDS.ABSENCE)) {
        dataStartRow++;
      } else {
        break;
      }
    }

    structure.dataStartRow = dataStartRow;

    if (!this.isValidStructure(structure)) {
      return null;
    }

    return structure as DetectedStructure;
  }

  private containsAnyKeyword(text: string, keywords: string[]): boolean {
    return keywords.some(keyword => text.includes(keyword));
  }

  private isComponentCode(cell: any): boolean {
    if (!cell || typeof cell !== 'string') return false;
    return cell.startsWith('#') && cell.endsWith('#') && cell.length > 2;
  }

  private hasComponentNames(row: any[]): boolean {
    const validCells = row.filter(cell =>
      cell &&
      typeof cell === 'string' &&
      cell.trim().length > 0 &&
      !this.isComponentCode(cell)
    );
    return validCells.length > 0;
  }

  private findColumnIndex(row: any[], keywords: string[]): number {
    for (let col = 0; col < row.length; col++) {
      const cell = row[col];
      if (cell && typeof cell === 'string') {
        if (keywords.some(keyword => cell.includes(keyword))) {
          return col;
        }
      }
    }
    return -1;
  }

  private isValidStructure(structure: Partial<DetectedStructure>): boolean {
    return structure.codesRow !== undefined &&
      structure.headerRow !== undefined &&
      structure.dataStartRow !== undefined &&
      structure.studentIdCol !== undefined &&
      structure.studentIdCol >= 0 &&
      structure.studentNameCol !== undefined &&
      structure.studentNameCol >= 0;
  }

  private extractMetadata(
    jsonData: any[][],
    structure: DetectedStructure
  ): { subjectName: string; className: string } {
    let subjectName = '';
    let className = '';

    if (structure.subjectRow !== undefined) {
      const subjectRow = jsonData[structure.subjectRow] || [];
      subjectName = this.findSubjectInRow(subjectRow);
    }

    if (structure.classRow !== undefined) {
      const classRow = jsonData[structure.classRow] || [];
      className = this.findClassInRow(classRow);
    }

    return { subjectName, className };
  }

private findSubjectInRow(row: any[]): string {
  const subjects = Object.keys(SUBJECT_TO_UNIT);
  
  for (const cell of row) {
    if (cell && typeof cell === 'string') {
      for (const subject of subjects) {
        if (cell.includes(subject)) {
          return subject;
        }
      }
      const cellTrimmed = cell.trim();
      for (const [partial, full] of Object.entries(this.SUBJECT_VARIATIONS)) {
        if (cellTrimmed.includes(partial) || partial.includes(cellTrimmed)) {
          return full;
        }
      }
    }
  }
  
  return '';
}

private findClassInRow(row: any[]): string {

  for (let i = 0; i < row.length; i++) {
    const cell = row[i];
    
    if (!cell || typeof cell !== 'string') continue;
    
    const cellTrimmed = cell.trim();
    
    if (this.containsAnyKeyword(cellTrimmed, this.KEYWORDS.CLASS)) {
      const colonParts = cellTrimmed.split(':');
      if (colonParts.length > 1) {
        const className = colonParts[1].trim();
        if (className.length > 0) return className;
      }
      
      if (i + 1 < row.length && row[i + 1]) {
        return String(row[i + 1]).trim();
      }
    }

    if (!this.containsAnyKeyword(cellTrimmed, this.KEYWORDS.CLASS) &&
        cellTrimmed.length > 0 &&
        cellTrimmed.length < 20 &&
        this.looksLikeClassCode(cellTrimmed)) {
      return cellTrimmed;
    }
  }
  
  return '';
}

private looksLikeClassCode(text: string): boolean {
  return /^[0-9]/.test(text) && /[A-Za-z]/.test(text);
}

  private extractComponents(
    jsonData: any[][],
    structure: DetectedStructure
  ): ExcelComponent[] {
    const codesRow = jsonData[structure.codesRow] || [];
    const components: ExcelComponent[] = [];

    for (let col = 0; col < codesRow.length; col++) {
      const code = codesRow[col];

      if (this.isComponentCode(code)) {
        let name = code;

        for (const nameRowIndex of structure.namesRows) {
          const nameRow = jsonData[nameRowIndex] || [];
          const cellName = nameRow[col];

          if (cellName && typeof cellName === 'string' && this.isValidComponentName(cellName)) {
            name = cellName.trim();
            break;
          }
        }

        components.push({
          code: String(code).trim(),
          name,
          colIndex: col
        });
      }
    }

    return components;
  }

  private isValidComponentName(name: any): boolean {
    if (!name) return false;
    const nameStr = String(name).trim();

    // Exclude sub-headers and invalid names
    return !this.containsAnyKeyword(nameStr, this.KEYWORDS.ABSENCE) &&
      nameStr !== 'النقطة' &&
      nameStr.length > 0;
  }


  private extractStudents(
    jsonData: any[][],
    structure: DetectedStructure,
    components: ExcelComponent[],
    className: string
  ) {
    const students = new Map();

    for (let row = structure.dataStartRow; row < jsonData.length; row++) {
      const rowData = jsonData[row];
      if (!rowData || rowData.length < 3) continue;

      const studentInfo = this.extractStudentInfo(rowData, structure, className);
      if (!studentInfo) continue;

      const grades = this.extractGrades(rowData, components);
      students.set(studentInfo.id, { ...studentInfo, grades });
    }

    return students;
  }

  private extractStudentInfo(
    rowData: any[],
    structure: DetectedStructure,
    className: string
  ): Omit<StudentInfo, 'grades'> | null {
    const studentId = rowData[structure.studentIdCol];
    const studentCode = structure.studentCodeCol >= 0 ? rowData[structure.studentCodeCol] : null;
    const studentName = rowData[structure.studentNameCol];
    const birthDate = structure.birthDateCol >= 0 ? rowData[structure.birthDateCol] : null;

    if (!studentId || !studentName) return null;

    return {
      id: String(studentId).trim(),
      name: String(studentName).trim(),
      studentId: studentCode ? String(studentCode).trim() : String(studentId).trim(),
      class: className || '',
      birthDate: birthDate ? String(birthDate).trim() : undefined
    };
  }

  private extractGrades(
    rowData: any[],
    components: ExcelComponent[]
  ): Map<string, number> {
    const grades = new Map<string, number>();

    components.forEach(comp => {
      const grade = rowData[comp.colIndex];
      if (this.isValidGrade(grade)) {
        const numGrade = typeof grade === 'number' ? grade : parseFloat(grade);
        if (!isNaN(numGrade)) {
          grades.set(comp.name, numGrade);
        }
      }
    });

    return grades;
  }

  private isValidGrade(grade: any): boolean {
    if (grade === null || grade === undefined || grade === '') return false;

    if (typeof grade === 'number') return true;
    if (typeof grade === 'string') {
      const trimmed = grade.trim();
      return trimmed.length > 0 && !isNaN(parseFloat(trimmed));
    }

    return false;
  }

  public validateExcelStructure(jsonData: any[][]): string[] {
    const errors: string[] = [];

    if (!jsonData || jsonData.length < 5) {
      errors.push('File structure is invalid - too few rows');
      return errors;
    }

    const structure = this.detectStructure(jsonData);

    if (!structure) {
      errors.push('Could not detect file structure automatically');
      return errors;
    }

    if (structure.codesRow === undefined) {
      errors.push('Component codes row not found');
    }

    if (structure.headerRow === undefined) {
      errors.push('Header row not found');
    }

    if (structure.studentIdCol < 0) {
      errors.push('Student ID column not found');
    }

    if (structure.studentNameCol < 0) {
      errors.push('Student name column not found');
    }

    return errors;
  }
}
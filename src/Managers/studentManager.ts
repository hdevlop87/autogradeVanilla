import type { AppController } from "../AppController";
import type { StudentJSON, ParsedExcelData, StudentInfo } from "../types";

export class StudentManager {
  private studentsData: Map<string, StudentJSON> = new Map();
  private currentStudentId: string | null = null;
  private app: AppController;
  constructor(app) {
    this.app = app;
  }

  generateStudentsArray(allExcelData: ParsedExcelData[]) {
    this.generateStudentJSONs(allExcelData);
    return this.getStudentsArray();
  }

  generateStudentJSONs(allExcelData: ParsedExcelData[]) {
    this.studentsData.clear();
    const allStudents = this.collectAllStudents(allExcelData);
    allStudents.forEach((student, studentId) => {
      const studentJSON = this.buildStudentJSON(student, allExcelData, studentId);
      if (studentJSON.subjects.length > 0) {
        this.studentsData.set(studentJSON.studentId, studentJSON);
      }
    });
    return this.studentsData.size;
  }

  private collectAllStudents(allExcelData: ParsedExcelData[]) {
    const allStudents = new Map<string, StudentInfo>();
    allExcelData.forEach(excelData => {
      excelData.students.forEach((studentData, studentId) => {
        if (!allStudents.has(studentId)) {
          const { grades, ...studentInfo } = studentData;
          allStudents.set(studentId, studentInfo);
        }
      });
    });
    return allStudents;
  }

  private buildStudentJSON(
    student: StudentInfo,
    allExcelData: ParsedExcelData[],
    studentId: string
  ) {
    const studentJSON = {
      id: student.id,
      name: student.name,
      studentId: student.studentId,
      class: student.class,
      birthDate: student.birthDate,
      subjects: []
    };

    allExcelData.forEach(excelData => {
      const studentData = excelData.students.get(studentId);

      if (studentData && studentData.grades.size > 0) {
        const components = [];

        excelData.components.forEach(comp => {
          const grade = studentData.grades.get(comp.name);
          if (grade !== undefined) {
            components.push({
              name: comp.name,
              point: grade
            });
          }
        });

        if (components.length > 0) {
          studentJSON.subjects.push({
            unit: excelData.unit,
            components: components
          });
        }
      }
    });

    return studentJSON;
  }

  selectFirstStudent() {
    const studentId = this.getFirstStudentId();
    if (studentId) {
      this.setCurrentStudent(studentId);
      this.app.emit('studentSelected', studentId);
    }
  }

  getFirstStudent() {
    const firstEntry = this.studentsData.entries().next().value;
    return firstEntry ? firstEntry[1] : null;
  }

  getStudent(studentId):any {
    return this.studentsData.get(studentId);
  }

  getStudentCount() {
    return this.studentsData.size;
  }

  hasStudents() {
    return this.studentsData.size > 0;
  }

  setCurrentStudent(studentId) {
    if (this.studentsData.has(studentId)) {
      this.currentStudentId = studentId;
      return true;
    }
    return false;
  }

  getCurrentStudentId() {
    return this.currentStudentId;
  }

  getCurrentStudent() {
    if (this.currentStudentId) {
      return this.studentsData.get(this.currentStudentId) || null;
    }
    return null;
  }

  getFirstStudentId() {
    const entries = Array.from(this.studentsData.entries());
    return entries.length > 0 ? entries[0][1].studentId : null;
  }

  clear() {
    this.studentsData.clear();
    this.currentStudentId = null;
  }

  getStudentsArray() {
    return Array.from(this.studentsData.values());
  }

  searchStudents(query) {
    const lowerQuery = query.toLowerCase();
    return this.getStudentsArray().filter(data =>
      data.name.toLowerCase().includes(lowerQuery) ||
      data.studentId.toLowerCase().includes(lowerQuery)
    );
  }

  exportStudentJSON(studentId) {
    const student = this.studentsData.get(studentId);
    return student ? JSON.stringify(student, null, 2) : null;
  }

  exportAllStudents() {
    const allData = Array.from(this.studentsData.values());
    return JSON.stringify(allData, null, 2);
  }
}
import type {SUBJECT_TO_UNIT, TEMPLATE_STRUCTURE } from "./config";

export interface ComponentData {
    name: string;
    point: any
}

export interface SubjectData {
    unit: string;
    components: ComponentData[];
}

export interface StudentInfo {
    id: string;
    name: string;
    studentId: string;
    class: string;
    birthDate?: string;
}

export interface StudentJSON extends StudentInfo{
    subjects: SubjectData[];
}

export interface TemplateUnit {
    unit: string;
    components: readonly string[];
}

export interface ExcelComponent {
    code: string;
    name: string;
    colIndex;
}

export interface ParsedExcelData {
    subject: string;
    unit: string;
    components: ExcelComponent[];
    students: Map<string, any>;
}

export type SubjectToUnitType = typeof SUBJECT_TO_UNIT
export type TemplateStructureType = typeof TEMPLATE_STRUCTURE

export type AppEvents = {
    'startProcessing': void
    'filesSelected': void
    'processStarted': void
    'clearData': void
    'printGrade': void
    'studentSelected': any
    'templateLoaded': any
};

export interface Template {
  id: string;
  name: string;
  structure: TemplateUnit[];
  componentVariations: Record<string, string[]>;
  subjectMapping: Record<string, string>;
}

export interface ClassTemplateMapping {
  [classId: string]: string; // classId -> templateId
}

export interface TemplateConfig {
  templates: Template[];
  classMappings: ClassTemplateMapping;
  defaultTemplateId?: string;
}
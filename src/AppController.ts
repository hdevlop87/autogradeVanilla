// appController.ts
import type { Emitter } from "mitt";
import mitt from "mitt";
import { FileManager } from "./Managers/fileManager";
import { StudentManager } from "./Managers/studentManager";
import { TableManager } from "./Managers/tableManager";
import { TemplateManager } from "./Managers/templateManager";
import { UIManager } from "./Managers/uiManager";
import type { AppEvents } from "./types";

export class AppController {
   public fileManager: FileManager;
   public studentManager: StudentManager;
   public uiManager: UIManager;
   public tableManager: TableManager;
   public templateManager: TemplateManager;

   public on: Emitter<AppEvents>['on'];
   public off: Emitter<AppEvents>['off'];
   public emit: Emitter<AppEvents>['emit'];

   constructor() {
      const emitter = mitt<AppEvents>();
      this.on = emitter.on.bind(emitter);
      this.off = emitter.off.bind(emitter);
      this.emit = emitter.emit.bind(emitter);

      this.templateManager = new TemplateManager();
      this.fileManager = new FileManager();
      this.uiManager = new UIManager(this);
      this.studentManager = new StudentManager(this);
      this.tableManager = new TableManager();

      this.on('processStarted', this.handleProcessFiles.bind(this));
      this.on('studentSelected', this.handleStudentClick.bind(this));
      this.on('printGrade', this.handlePrint.bind(this));
   }

   async handleProcessFiles() {
      const data = await this.fileManager.processFiles();
      const studentsArray = this.studentManager.generateStudentsArray(data);
      this.uiManager.showProcessingStatus();
      this.uiManager.displayFilesStatus(data);
      this.uiManager.displayStudentsList(studentsArray);
      this.studentManager.selectFirstStudent();
   }

   handleStudentClick(studentId) {
      const student = this.studentManager.getStudent(studentId);
      this.studentManager.setCurrentStudent(studentId);

      const template = student.class
         ? this.templateManager.getTemplateForClass(student.class)
         : this.templateManager.getActiveTemplate();

      this.tableManager.setTemplate(template);
      this.uiManager.displayStudentInfo(student);
      this.uiManager.updateActiveCard(studentId);
      this.uiManager.setPrintButtonState(true);
      this.uiManager.scrollToTableOnMobile();
      this.tableManager.updateTable(student);
   }

   handlePrint() {
      window.print();
   }

   handleClearData() {
      this.studentManager.clear();
      this.fileManager.reset();
      this.uiManager.resetUI();
      this.tableManager.initializeEmptyTable();
   }

   async loadTemplateFromFile(file: File) {
      const text = await file.text();
      this.templateManager.importConfig(text);
      const template = this.templateManager.getActiveTemplate();
      if (template) {
         this.tableManager.setTemplate(template);
         this.uiManager.showTemplateToast(`✓ تم تحميل القالب: ${template.name}`);
      }
   }

   async initialize() {
      const hasTemplate = this.templateManager.hasTemplates();

      if (hasTemplate) {
         const template = this.templateManager.getActiveTemplate();
         if (template) {
            this.tableManager.setTemplate(template);
         }
      }

      this.tableManager.initializeEmptyTable();
      this.uiManager.resetUI();
   }
}
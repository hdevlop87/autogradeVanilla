import { ExcelManager } from "./ExcelManager";

export class FileManager {
  private allExcelData = [];
  private fileInput: HTMLInputElement | null;
  private excelManager: ExcelManager;

  constructor() {
    this.excelManager = new ExcelManager();
    this.fileInput = document.getElementById('fileInput') as HTMLInputElement;
  }

  getAllExcelData() {
    return this.allExcelData;
  }

  getFiles() {
    return this.fileInput?.files || null;
  }

  hasFiles() {
    const files = this.getFiles();
    return files !== null && files.length > 0;
  }

  async processFiles() {
    const files = this.getFiles();
    
    if (!files || files.length === 0) {
      throw new Error('No files selected');
    }

    this.allExcelData = await this.excelManager.parseMultipleFiles(files);
    
    return this.allExcelData;
  }

  reset() {
    if (this.fileInput) {
      this.fileInput.value = '';
    }
    this.allExcelData = [];
  }
}
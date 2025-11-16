// Managers/uiManager.ts
import type { AppController } from '../AppController';
import type { StudentJSON, ParsedExcelData } from '../types';

export class UIManager {

  private studentsList: HTMLElement | null;
  private studentCount: HTMLElement | null;
  private noStudents: HTMLElement | null;
  private displayStudentName: HTMLElement | null;
  private displayStudentClass: HTMLElement | null;
  private printButton: HTMLButtonElement | null;
  private filesStatus: HTMLElement | null;
  private filesList: HTMLElement | null;
  private processButton: HTMLButtonElement | null;
  private app: AppController;
  private uploadArea: HTMLElement;
  private fileInput: HTMLInputElement;
  private clearButton: HTMLButtonElement;
  private templateInput: HTMLInputElement | null;
  private templateGearBtn: HTMLButtonElement | null;
  private templateToast: HTMLElement | null;
  private templateToastMessage: HTMLElement | null;

  constructor(app) {
    this.app = app;
    this.studentsList = document.getElementById('studentsList');
    this.studentCount = document.getElementById('studentCount');
    this.noStudents = document.getElementById('noStudents');
    this.displayStudentName = document.getElementById('displayStudentName');
    this.displayStudentClass = document.getElementById('displayStudentClass');
    this.filesStatus = document.getElementById('filesStatus');
    this.filesList = document.getElementById('filesList');
    this.uploadArea = document.getElementById('uploadArea') as HTMLInputElement;
    this.fileInput = document.getElementById('fileInput') as HTMLInputElement;
    this.printButton = document.getElementById('printButton') as HTMLButtonElement;
    this.processButton = document.getElementById('processExcelFiles') as HTMLButtonElement;
    this.clearButton = document.getElementById('clearButton') as HTMLButtonElement;
    this.templateInput = document.getElementById('templateInput') as HTMLInputElement;
    this.templateGearBtn = document.getElementById('templateGearBtn') as HTMLButtonElement;
    this.templateToast = document.getElementById('templateToast');
    this.templateToastMessage = document.getElementById('templateToastMessage');

    this.setupEventListeners();
  }

  setupEventListeners() {
    if (this.uploadArea && this.fileInput) {
      this.uploadArea.addEventListener('click', () => this.fileInput?.click())
    }

    if (this.fileInput) {
      this.fileInput.addEventListener('change', () => {
        this.setProcessButtonState(true)
        this.app.emit('filesSelected');
      });
    }

    if (this.printButton) {
      this.printButton.addEventListener('click', () => {
        this.app.emit('printGrade');
      });
    }

    if (this.processButton) {
      this.processButton.addEventListener('click', () => {
        this.app.emit('processStarted');
      });
    }

    if (this.clearButton) {
      this.clearButton.addEventListener('click', () => {
        this.resetUI();
        this.app.emit('clearData');
      });
    }

    if (this.templateGearBtn && this.templateInput) {
      this.templateGearBtn.addEventListener('click', () => {
        this.templateInput?.click();
      });

      this.templateInput.addEventListener('change', async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          this.app.emit('templateLoaded',file);
          // await this.app.loadTemplateFromFile(file);
          // (e.target as HTMLInputElement).value = '';
        }
      });
    }
  }

  showProcessingStatus() {
    if (this.filesStatus && this.filesList) {
      this.filesStatus.classList.remove('hidden');
      this.filesList.innerHTML = '<p class="text-gray-500">⏳ جاري معالجة الملفات...</p>';
    }
  }

  showError(message) {
    if (this.filesList) {
      this.filesList.innerHTML = `<p class="text-red-500">${message}</p>`;
    }
  }

  displayFilesStatus(data: ParsedExcelData[]) {
    if (this.filesList) {
      this.filesList.innerHTML = data.map(excelData => `
        <div class="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
          <span class="text-2xl">✅</span>
          <div class="flex-1">
            <p class="font-bold text-green-800">${excelData.subject}</p>
            <p class="text-sm text-gray-600">${excelData.students.size} تلميذ - ${excelData.components.length} مكون</p>
          </div>
        </div>
      `).join('');
    }
  }

  displayStudentInfo(data: StudentJSON) {
    if (!data) return;
    if (this.displayStudentName) {
      this.displayStudentName.textContent = data.name;
    }
    if (this.displayStudentClass) {
      this.displayStudentClass.textContent = data.class;
    }
  }

  displayStudentsList(studentsArray) {
    if (!this.studentsList || !this.studentCount || !this.noStudents) return;

    if (studentsArray.length === 0) {
      this.studentsList.innerHTML = '<p class="text-red-500">❌ لم يتم العثور على بيانات تلاميذ</p>';
      return;
    }

    this.noStudents.style.display = 'none';
    this.studentCount.textContent = `(${studentsArray.length} تلميذ)`;

    this.studentsList.innerHTML = studentsArray.map(student => `
        <div class="student-card flex items-center gap-3 p-2 border rounded-lg transition cursor-pointer"
             data-student-id="${student.studentId}">
                    <img src="/student.png" alt="${student.name}" class="w-9 h-9 rounded-full object-cover">
            <div class="flex-1">
                <p class="font-bold text-blue-900">${student.name}</p>
                <p class="text-sm text-gray-600">رقم التلميذ: ${student.studentId}</p>
            </div>
        </div>
    `).join('');

    const cards = this.studentsList.querySelectorAll('.student-card');
    cards.forEach(card => {
      card.addEventListener('click', () => {
        const studentId = (card as HTMLElement).dataset.studentId;
        if (studentId) {
          this.app.emit('studentSelected', studentId);
        }
      });
    });
  }

  updateActiveCard(studentId) {
    const cards = document.querySelectorAll('.student-card');
    const activeClasses = ['bg-gradient-to-br', 'from-emerald-100', 'to-emerald-200', 'border-emerald-500'];

    cards.forEach(card => {
      const cardElement = card as HTMLElement;
      if (cardElement.dataset.studentId === studentId) {
        cardElement.classList.add(...activeClasses);
      } else {
        cardElement.classList.remove(...activeClasses);
      }
    });
  }

  setPrintButtonState(enabled) {
    if (this.printButton) {
      this.printButton.disabled = !enabled;
    }
  }

  setProcessButtonState(enabled) {
    if (this.processButton) {
      this.processButton.disabled = !enabled;
      const enabledClasses = ['bg-blue-600', 'hover:bg-blue-700', 'cursor-pointer'];
      const disabledClasses = ['bg-gray-400', 'opacity-70', 'cursor-not-allowed'];
      if (enabled) {
        this.processButton.classList.remove(...disabledClasses);
        this.processButton.classList.add(...enabledClasses);
      } else {
        this.processButton.classList.remove(...enabledClasses);
        this.processButton.classList.add(...disabledClasses);
      }
    }
  }

  scrollToTableOnMobile() {
    if (window.innerWidth < 1024) {
      const printContainer = document.querySelector('.print-container');
      if (printContainer) {
        printContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  showTemplateToast(message: string) {
    if (this.templateToast && this.templateToastMessage) {
      this.templateToastMessage.textContent = message;
      this.templateToast.classList.remove('hidden');
      
      setTimeout(() => {
        this.templateToast?.classList.add('hidden');
      }, 3000);
    }
  }

  hideTemplateGearBtn() {
    if (this.templateGearBtn) {
      this.templateGearBtn.style.display = 'none';
    }
  }

  resetUI() {
    if (this.noStudents) {
      this.noStudents.style.display = 'block';
    }

    if (this.studentsList) {
      this.studentsList.innerHTML = '';
    }

    if (this.studentCount) {
      this.studentCount.textContent = '';
    }

    if (this.displayStudentName) {
      this.displayStudentName.textContent = '-';
    }

    if (this.displayStudentClass) {
      this.displayStudentClass.textContent = '-';
    }

    if (this.filesStatus) {
      this.filesStatus.classList.add('hidden');
    }

    this.setPrintButtonState(false);
    this.setProcessButtonState(false);
    document.querySelectorAll('.student-card').forEach(card => {
      card.classList.remove('active');
    });
  }
}
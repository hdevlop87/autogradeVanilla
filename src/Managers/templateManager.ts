// Managers/templateManager.ts
import type { Template, ClassTemplateMapping, TemplateConfig } from "../types";

const STORAGE_KEY = 'app_template_config';

export class TemplateManager {
  private templates: Map<string, Template> = new Map();
  private classMappings: ClassTemplateMapping = {};
  private activeTemplateId: string | null = null;

  constructor() {
    this.loadFromStorage();
  }

  hasTemplates(): boolean {
    return this.templates.size > 0;
  }

  addTemplate(template: Template): void {
    this.templates.set(template.id, template);
    if (!this.activeTemplateId) {
      this.activeTemplateId = template.id;
    }
  }

  getTemplate(id: string): Template | undefined {
    return this.templates.get(id);
  }

  getActiveTemplate(): Template | null {
    return this.activeTemplateId ? this.templates.get(this.activeTemplateId) || null : null;
  }

  setActiveTemplate(id: string): boolean {
    if (this.templates.has(id)) {
      this.activeTemplateId = id;
      this.saveToStorage();
      return true;
    }
    return false;
  }

  getTemplateForClass(classId: string): Template | null {
    const baseClass = classId.split('-')[0];
    const templateId = this.classMappings[baseClass] || this.classMappings[classId];
    return templateId ? this.getTemplate(templateId) || this.getActiveTemplate() : this.getActiveTemplate();
  }

  setClassMapping(classId: string, templateId: string): void {
    this.classMappings[classId] = templateId;
    this.saveToStorage();
  }

  getClassMapping(classId: string): string | undefined {
    return this.classMappings[classId];
  }

  getAllTemplates(): Template[] {
    return Array.from(this.templates.values());
  }

  removeTemplate(id: string): boolean {
    if (this.activeTemplateId === id) {
      const remaining = Array.from(this.templates.keys()).filter(k => k !== id);
      this.activeTemplateId = remaining[0] || null;
    }
    const deleted = this.templates.delete(id);
    if (deleted) this.saveToStorage();
    return deleted;
  }

  private saveToStorage(): void {
    const config: TemplateConfig = {
      templates: Array.from(this.templates.values()),
      classMappings: this.classMappings,
      defaultTemplateId: this.activeTemplateId || undefined
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }

  private loadFromStorage(): void {
    try {
      const configData = localStorage.getItem(STORAGE_KEY);
      if (configData) {
        const config: TemplateConfig = JSON.parse(configData);
        config.templates.forEach(t => this.templates.set(t.id, t));
        this.classMappings = config.classMappings || {};
        this.activeTemplateId = config.defaultTemplateId || null;
      }
    } catch (error) {
      console.error('Failed to load config from storage:', error);
    }
  }

  clearStorage(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.templates.clear();
    this.classMappings = {};
    this.activeTemplateId = null;
  }

  exportConfig(): string {
    const config: TemplateConfig = {
      templates: Array.from(this.templates.values()),
      classMappings: this.classMappings,
      defaultTemplateId: this.activeTemplateId || undefined
    };
    return JSON.stringify(config, null, 2);
  }

  importConfig(json: string): void {
    const config: TemplateConfig = JSON.parse(json);
    config.templates.forEach(t => this.templates.set(t.id, t));
    this.classMappings = config.classMappings || {};
    this.activeTemplateId = config.defaultTemplateId || config.templates[0]?.id || null;
    this.saveToStorage();
  }
}
export type SvgFieldType = 'text' | 'textarea' | 'color' | 'number' | 'image' | 'imageList';

export interface SvgTemplateField {
  key: string;
  label: string;
  type: SvgFieldType;
  defaultValue?: unknown;
  required?: boolean;
  hint?: string;
}

export type SvgCategory = 'expand' | 'gallery' | 'switch' | 'scroll' | 'tabs';

export interface SvgInteractiveTemplate {
  id: string;
  name: string;
  category: SvgCategory;
  description: string;
  sourcePackId?: string;
  fields: SvgTemplateField[];
  renderSvgHtml: (values: Record<string, unknown>, primaryColor: string) => string;
}

export function getDefaultSvgValues(template: SvgInteractiveTemplate): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of template.fields) {
    result[field.key] = Array.isArray(field.defaultValue)
      ? [...field.defaultValue]
      : field.defaultValue;
  }
  return result;
}

import type { CustomStyleItem, InstalledTemplatePack } from '../storage/schema';
import { BUILT_IN_STYLE_TEMPLATES } from './styles/builtInStyles';
import type { StyleTemplate } from './styles/types';

export function getAllStyleTemplates(
  customTemplates: CustomStyleItem[] = [],
  _installedPacks: InstalledTemplatePack[] = [],
): StyleTemplate[] {
  const customAsTemplates: StyleTemplate[] = customTemplates.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    tags: item.tags,
    author: 'local-custom',
    supportsWrapSelection: false,
    render: () => item.html,
  }));

  return [...BUILT_IN_STYLE_TEMPLATES, ...customAsTemplates];
}

export function findStyleTemplateById(
  id: string,
  customTemplates: CustomStyleItem[] = [],
  installedPacks: InstalledTemplatePack[] = [],
): StyleTemplate | undefined {
  return getAllStyleTemplates(customTemplates, installedPacks).find((t) => t.id === id);
}

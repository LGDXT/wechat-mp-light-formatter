import type { CustomStyleItem, InstalledTemplatePack } from '../storage/schema';
import { compileInstalledPacks } from './packLoader';
import { BUILT_IN_STYLE_TEMPLATES } from './styles/builtInStyles';
import type { StyleTemplate } from './styles/types';
import { BUILT_IN_SVG_TEMPLATES } from './svg/builtInSvgTemplates';
import type { SvgInteractiveTemplate } from './svg/types';

export function getAllStyleTemplates(
  customTemplates: CustomStyleItem[] = [],
  installedPacks: InstalledTemplatePack[] = [],
): StyleTemplate[] {
  const { styles: packStyles } = compileInstalledPacks(installedPacks);

  const customAsTemplates: StyleTemplate[] = customTemplates.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    tags: item.tags,
    author: 'local-custom',
    supportsWrapSelection: false,
    render: () => item.html,
  }));

  return [...BUILT_IN_STYLE_TEMPLATES, ...packStyles, ...customAsTemplates];
}

export function findStyleTemplateById(
  id: string,
  customTemplates: CustomStyleItem[] = [],
  installedPacks: InstalledTemplatePack[] = [],
): StyleTemplate | undefined {
  return getAllStyleTemplates(customTemplates, installedPacks).find((t) => t.id === id);
}

export function getAllSvgTemplates(
  installedPacks: InstalledTemplatePack[] = [],
): SvgInteractiveTemplate[] {
  const { svgTemplates: packSvgs } = compileInstalledPacks(installedPacks);
  return [...BUILT_IN_SVG_TEMPLATES, ...packSvgs];
}

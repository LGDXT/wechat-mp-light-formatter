import {
  type DeclarativeStyleItem,
  type DeclarativeSvgItem,
  type InstalledTemplatePack,
  type TemplatePackManifest,
  TemplatePackManifestSchema,
} from '../storage/schema';
import { borderRadiusToPx, isValidCssColor, normalizeHex } from '../utils/color';
import { escapeHtml, isWeChatImageUrl, sanitizeForWeChat } from '../utils/sanitizer';
import type { StyleTemplate } from './styles/types';
import type { SvgInteractiveTemplate, SvgTemplateField } from './svg/types';

export const MAX_PACK_JSON_BYTES = 512 * 1024; // 512KB

/**
 * Parse, validate with zod, and pre-sanitize a community JSON template pack.
 */
export function parseAndValidateTemplatePack(jsonText: string): TemplatePackManifest {
  const bytes = new TextEncoder().encode(jsonText).length;
  if (bytes > MAX_PACK_JSON_BYTES) {
    throw new Error('模板包体积超过 512KB 上限，无法导入。');
  }

  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('模板包不是有效的 JSON 格式。');
  }

  const parsed = TemplatePackManifestSchema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new Error(
      `模板包 Schema 校验失败（${firstIssue?.path.join('.') || 'root'}）：${firstIssue?.message ?? '格式错误'}`,
    );
  }

  // Pre-sanitize every declarative template string at import time (defense in depth)
  const manifest = parsed.data;
  return {
    ...manifest,
    styles: manifest.styles.map((item) => ({
      ...item,
      htmlTemplate: sanitizeForWeChat(item.htmlTemplate, {
        allowSvg: true,
        stripWeChatInternalAttrs: true,
      }),
    })),
    svgTemplates: manifest.svgTemplates.map((item) => ({
      ...item,
      svgTemplate: sanitizeForWeChat(item.svgTemplate, {
        allowSvg: true,
        stripWeChatInternalAttrs: true,
      }),
    })),
  };
}

/**
 * Contextual field value formatting & validation by field type.
 */
function formatFieldValue(
  field: SvgTemplateField,
  rawVal: unknown,
  fallbackColor: string,
): string | string[] {
  switch (field.type) {
    case 'text':
    case 'textarea': {
      const str = typeof rawVal === 'string' ? rawVal : String(field.defaultValue ?? '');
      return escapeHtml(str);
    }
    case 'color': {
      const candidate = typeof rawVal === 'string' ? rawVal.trim() : '';
      return isValidCssColor(candidate) ? normalizeHex(candidate) : normalizeHex(fallbackColor);
    }
    case 'number': {
      const n = Number(rawVal);
      if (Number.isFinite(n)) return String(Math.max(-10000, Math.min(10000, n)));
      const def = Number(field.defaultValue);
      return Number.isFinite(def) ? String(def) : '0';
    }
    case 'image': {
      const url = typeof rawVal === 'string' ? rawVal.trim() : '';
      return isWeChatImageUrl(url) ? escapeHtml(url) : '';
    }
    case 'imageList': {
      const list = Array.isArray(rawVal) ? rawVal : [];
      return list
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((url) => isWeChatImageUrl(url))
        .slice(0, 6)
        .map((url) => escapeHtml(url));
    }
  }
}

/**
 * Pure declarative template interpolation supporting:
 * - `{{#each fieldKey}}...{{this}}...{{/each}}` restricted loop blocks (no JS eval)
 * - `{{key}}` scalar placeholder substitution
 */
export function renderDeclarativeTemplate(
  templateStr: string,
  scalarValues: Record<string, string>,
  arrayValues: Record<string, string[]> = {},
): string {
  // 1. Expand restricted {{#each key}}...{{/each}} blocks
  let output = templateStr.replace(
    /\{\{#each\s+([a-zA-Z0-9_]+)\s*\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_match, key: string, body: string) => {
      const items = arrayValues[key];
      if (!items || items.length === 0) return '';
      return items
        .map((itemVal, idx) =>
          body
            .replace(/\{\{\s*this\s*\}\}/g, itemVal)
            .replace(/\{\{\s*@index\s*\}\}/g, String(idx + 1)),
        )
        .join('');
    },
  );

  // 2. Replace scalar {{key}} placeholders
  output = output.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    return scalarValues[key] ?? '';
  });

  // 3. Final WeChat security sanitization before editor injection
  return sanitizeForWeChat(output, {
    allowSvg: true,
    stripWeChatInternalAttrs: true,
  });
}

export function compilePackStyleItem(
  packId: string,
  author: string,
  item: DeclarativeStyleItem,
): StyleTemplate {
  return {
    id: `${packId}:${item.id}`,
    name: item.name,
    category: item.category,
    tags: item.tags,
    author,
    sourcePackId: packId,
    supportsWrapSelection: item.supportsWrapSelection,
    render: ({ content, primaryColor, borderRadius = 'md' }) => {
      const safeColor = isValidCssColor(primaryColor)
        ? normalizeHex(primaryColor)
        : '#07C160';
      const safeRadius = borderRadiusToPx(borderRadius);
      // Allow safe inline formatting in wrapped content while sanitizing final output
      const safeContent = content
        ? sanitizeForWeChat(content, { allowSvg: false, stripWeChatInternalAttrs: true })
        : '示例排版文字内容';

      return renderDeclarativeTemplate(item.htmlTemplate, {
        content: safeContent,
        primaryColor: safeColor,
        borderRadius: safeRadius,
      });
    },
  };
}

export function compilePackSvgItem(
  packId: string,
  item: DeclarativeSvgItem,
): SvgInteractiveTemplate {
  return {
    id: `${packId}:${item.id}`,
    name: item.name,
    category: item.category,
    description: item.description,
    sourcePackId: packId,
    fields: item.fields,
    renderSvgHtml: (values, primaryColor) => {
      const safePrimary = isValidCssColor(primaryColor)
        ? normalizeHex(primaryColor)
        : '#07C160';
      const scalars: Record<string, string> = {
        primaryColor: safePrimary,
      };
      const arrays: Record<string, string[]> = {};

      for (const field of item.fields) {
        const formatted = formatFieldValue(field, values[field.key], safePrimary);
        if (Array.isArray(formatted)) {
          arrays[field.key] = formatted;
        } else {
          scalars[field.key] = formatted;
        }
      }

      return renderDeclarativeTemplate(item.svgTemplate, scalars, arrays);
    },
  };
}

export function compileInstalledPacks(installedPacks: InstalledTemplatePack[]): {
  styles: StyleTemplate[];
  svgTemplates: SvgInteractiveTemplate[];
} {
  const styles: StyleTemplate[] = [];
  const svgTemplates: SvgInteractiveTemplate[] = [];

  for (const pack of installedPacks) {
    if (!pack.enabled) continue;
    for (const s of pack.manifest.styles) {
      styles.push(compilePackStyleItem(pack.packId, pack.manifest.author, s));
    }
    for (const svg of pack.manifest.svgTemplates) {
      svgTemplates.push(compilePackSvgItem(pack.packId, svg));
    }
  }

  return { styles, svgTemplates };
}

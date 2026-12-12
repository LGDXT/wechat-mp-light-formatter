import { z } from 'zod';
import { DEFAULT_PRIMARY_COLOR, isValidCssColor } from '../utils/color';

export const SCHEMA_VERSION = 1 as const;

export const BorderRadiusSchema = z.enum(['none', 'sm', 'md', 'lg']);
export const SurfaceToneSchema = z.enum(['light', 'subtle', 'solid']);
export const DrawerTabSchema = z.enum(['styles', 'svg', 'format', 'tools', 'settings']);

export const UserSettingsSchema = z.object({
  drawerWidth: z.number().min(320).max(440).default(360),
  primaryColor: z
    .string()
    .refine(isValidCssColor, 'Invalid CSS color')
    .default(DEFAULT_PRIMARY_COLOR),
  lastAppliedThemeColor: z
    .string()
    .refine(isValidCssColor, 'Invalid CSS color')
    .default(DEFAULT_PRIMARY_COLOR),
  borderRadius: BorderRadiusSchema.default('md'),
  surfaceTone: SurfaceToneSchema.default('subtle'),
  floatingButtonY: z.number().min(40).max(2000).default(220),
  hideFloatingButton: z.boolean().default(false),
  activeTab: DrawerTabSchema.default('styles'),
});

export type UserSettings = z.infer<typeof UserSettingsSchema>;

export const FormatRuleConfigSchema = z.object({
  fontSize: z.number().min(12).max(22).default(15),
  lineHeight: z.number().min(1.2).max(2.6).default(1.75),
  letterSpacing: z.number().min(0).max(4).default(0.5),
  paragraphSpacing: z.number().min(4).max(40).default(16),
  textColor: z.string().refine(isValidCssColor).default('#3F3F3F'),
  justify: z.boolean().default(true),
  firstLineIndent: z.boolean().default(false),
  panguSpacing: z.boolean().default(true),
  cleanEmptyLines: z.boolean().default(true),
  trimWhitespace: z.boolean().default(true),
  clearExternalStyles: z.boolean().default(true),
});

export type FormatRuleConfig = z.infer<typeof FormatRuleConfigSchema>;

export const FormatPresetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40),
  description: z.string().max(120).optional(),
  isBuiltIn: z.boolean().optional(),
  rules: FormatRuleConfigSchema,
});

export type FormatPreset = z.infer<typeof FormatPresetSchema>;

export const StyleCategorySchema = z.enum([
  'title',
  'card',
  'quote',
  'divider',
  'guide',
  'custom',
]);

export const CustomStyleItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  category: StyleCategorySchema.default('custom'),
  tags: z.array(z.string().max(24)).default([]),
  html: z.string().min(1).max(100_000),
  createdAt: z.number(),
});

export type CustomStyleItem = z.infer<typeof CustomStyleItemSchema>;

export const SvgFieldTypeSchema = z.enum([
  'text',
  'textarea',
  'color',
  'number',
  'image',
  'imageList',
]);

export const SvgTemplateFieldSchema = z.object({
  key: z.string().regex(/^[a-zA-Z0-9_]+$/),
  label: z.string().min(1).max(50),
  type: SvgFieldTypeSchema,
  defaultValue: z.unknown(),
  required: z.boolean().optional(),
  hint: z.string().max(140).optional(),
});

export const DeclarativeStyleItemSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(60),
  category: z.enum(['title', 'card', 'quote', 'divider', 'guide']),
  tags: z.array(z.string().max(24)).default([]),
  supportsWrapSelection: z.boolean().default(false),
  htmlTemplate: z.string().min(1).max(120_000),
});

export const DeclarativeSvgItemSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(60),
  category: z.enum(['expand', 'gallery', 'switch', 'scroll', 'tabs']),
  description: z.string().max(200),
  fields: z.array(SvgTemplateFieldSchema),
  svgTemplate: z.string().min(1).max(200_000),
});

export const TemplatePackManifestSchema = z.object({
  schemaVersion: z.literal(1),
  packId: z.string().regex(/^[a-z0-9][a-z0-9-_]{1,63}$/),
  name: z.string().min(1).max(60),
  version: z.string().min(1).max(24),
  author: z.string().min(1).max(60),
  license: z.string().min(1).max(40),
  description: z.string().max(240).optional(),
  homepage: z.string().url().optional(),
  styles: z.array(DeclarativeStyleItemSchema).default([]),
  svgTemplates: z.array(DeclarativeSvgItemSchema).default([]),
});

export type TemplatePackManifest = z.infer<typeof TemplatePackManifestSchema>;
export type DeclarativeStyleItem = z.infer<typeof DeclarativeStyleItemSchema>;
export type DeclarativeSvgItem = z.infer<typeof DeclarativeSvgItemSchema>;

export const InstalledTemplatePackSchema = z.object({
  packId: z.string().min(1),
  enabled: z.boolean().default(true),
  sourceUrl: z.string().url().optional(),
  installedAt: z.number(),
  updatedAt: z.number(),
  manifest: TemplatePackManifestSchema,
});

export type InstalledTemplatePack = z.infer<typeof InstalledTemplatePackSchema>;

export const StorageDataSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION).default(SCHEMA_VERSION),
  userSettings: UserSettingsSchema.default({}),
  formatPresets: z.array(FormatPresetSchema).default([]),
  favoriteTemplateIds: z.array(z.string()).default([]),
  customTemplates: z.array(CustomStyleItemSchema).default([]),
  installedPacks: z.array(InstalledTemplatePackSchema).default([]),
});

export type StorageData = z.infer<typeof StorageDataSchema>;

export const DEFAULT_FORMAT_PRESETS: FormatPreset[] = [
  {
    id: 'preset-minimal-notes',
    name: '极简干货',
    description: '15px 紧凑清晰，适合技术教程与方法论文章',
    isBuiltIn: true,
    rules: {
      fontSize: 15,
      lineHeight: 1.75,
      letterSpacing: 0.5,
      paragraphSpacing: 16,
      textColor: '#3F3F3F',
      justify: true,
      firstLineIndent: false,
      panguSpacing: true,
      cleanEmptyLines: true,
      trimWhitespace: true,
      clearExternalStyles: true,
    },
  },
  {
    id: 'preset-clean-reading',
    name: '清爽阅读',
    description: '16px 舒朗行距，适合随笔、观点与故事长文',
    isBuiltIn: true,
    rules: {
      fontSize: 16,
      lineHeight: 1.9,
      letterSpacing: 0.8,
      paragraphSpacing: 20,
      textColor: '#333333',
      justify: true,
      firstLineIndent: false,
      panguSpacing: true,
      cleanEmptyLines: true,
      trimWhitespace: true,
      clearExternalStyles: true,
    },
  },
  {
    id: 'preset-formal-report',
    name: '正式公文 / 通知',
    description: '首行缩进两字符，适合通知公告与正式发布',
    isBuiltIn: true,
    rules: {
      fontSize: 15,
      lineHeight: 1.8,
      letterSpacing: 0.5,
      paragraphSpacing: 14,
      textColor: '#2B2B2B',
      justify: true,
      firstLineIndent: true,
      panguSpacing: true,
      cleanEmptyLines: true,
      trimWhitespace: true,
      clearExternalStyles: true,
    },
  },
];

export function createDefaultStorageData(): StorageData {
  return {
    schemaVersion: SCHEMA_VERSION,
    userSettings: UserSettingsSchema.parse({}),
    formatPresets: DEFAULT_FORMAT_PRESETS.map((p) => ({ ...p, rules: { ...p.rules } })),
    favoriteTemplateIds: [],
    customTemplates: [],
    installedPacks: [],
  };
}

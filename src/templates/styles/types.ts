export interface StyleVariantOptions {
  content?: string;
  primaryColor: string;
  borderRadius?: 'none' | 'sm' | 'md' | 'lg';
  surfaceTone?: 'light' | 'subtle' | 'solid';
}

export type StyleCategory = 'title' | 'card' | 'quote' | 'divider' | 'guide' | 'custom';

export interface StyleTemplate {
  id: string;
  name: string;
  category: StyleCategory;
  tags: string[];
  author?: string;
  sourcePackId?: string;
  supportsWrapSelection: boolean;
  render: (options: StyleVariantOptions) => string;
}

import { beforeEach, describe, expect, it } from 'vitest';
import { BUILT_IN_STYLE_TEMPLATES } from '../src/templates/styles/builtInStyles';
import {
  applyPanguToText,
  clearArticleFormatting,
  formatArticleHtml,
  replaceArticleThemeColor,
} from '../src/formatters/globalFormatter';
import { DEFAULT_FORMAT_PRESETS } from '../src/storage/schema';
import { checkWeChatCompliance, sanitizeForWeChat } from '../src/utils/sanitizer';
import {
  attachPmSliceAttribute,
  extractSafeInlineSelection,
  findWeChatBodyEditor,
} from '../src/editor-bridge/bridge';
import {
  __resetMemoryStoreForTests,
  exportConfigJson,
  importConfigJson,
  loadStorageData,
  updateUserSettings,
} from '../src/storage';

describe('Phase 1: Built-in style templates & WeChat compliance', () => {
  it('provides 19 original built-in style templates across all categories', () => {
    expect(BUILT_IN_STYLE_TEMPLATES.length).toBe(19);
    const categories = new Set(BUILT_IN_STYLE_TEMPLATES.map((t) => t.category));
    expect(categories).toEqual(new Set(['title', 'card', 'quote', 'divider', 'guide']));
  });

  it('every built-in style template passes WeChat compliance checks across all variants', () => {
    const radii = ['none', 'sm', 'md', 'lg'] as const;
    const tones = ['light', 'subtle', 'solid'] as const;

    for (const tpl of BUILT_IN_STYLE_TEMPLATES) {
      for (const borderRadius of radii) {
        for (const surfaceTone of tones) {
          const html = tpl.render({
            content: '测试标题与正文内容',
            primaryColor: '#2B5B84',
            borderRadius,
            surfaceTone,
          });
          const sanitized = sanitizeForWeChat(html);
          const issues = checkWeChatCompliance(sanitized).filter((i) => i.severity === 'error');
          expect(issues, `Template ${tpl.id} (${borderRadius}/${surfaceTone}) failed compliance`).toEqual([]);
          expect(sanitized).not.toMatch(/font-family/i);
          expect(sanitized).not.toMatch(/!important/i);
        }
      }
    }
  });
});

describe('Phase 1: Global formatter & theme color replacement', () => {
  const defaultRules = DEFAULT_FORMAT_PRESETS[0]!.rules;

  it('applies Pangu spacing while skipping URLs', () => {
    const input = '使用React19开发公众号插件，详见https://mp.weixin.qq.com/cgi-bin/appmsg?v=123文档';
    const output = applyPanguToText(input);
    expect(output).toBe(
      '使用 React19 开发公众号插件，详见 https://mp.weixin.qq.com/cgi-bin/appmsg?v=123 文档',
    );
  });

  it('formats body paragraphs, cleans external styles, and protects SVG/pre/custom cards', () => {
    const raw = `
      <p class="mso-normal" style="font-family: 'Microsoft YaHei'; background-color: yellow;">   测试中文123排版   </p>
      <p><br></p>
      <p>&nbsp;</p>
      <pre style="overflow-x: auto;"><code>const a = "中文123不加空格";</code></pre>
      <section data-wx-fmt-block="style" style="border-left: 4px solid #07C160;"><p style="font-size: 17px;">受保护标题</p></section>
    `;
    const formatted = formatArticleHtml(raw, defaultRules);
    expect(formatted).toContain('测试中文 123 排版');
    expect(formatted).not.toMatch(/font-family/i);
    expect(formatted).not.toMatch(/background-color:\s*yellow/i);
    expect(formatted).toContain('const a = "中文123不加空格";');
    expect(formatted).toContain('受保护标题');
    expect(formatted).toContain('font-size: 17px');
  });

  it('does not indent image-only paragraphs and preserves captions and WeChat data-* attributes', () => {
    const raw = `
      <p><img src="https://mmbiz.qpic.cn/a.png" data-src="https://mmbiz.qpic.cn/a.png" data-imgfileid="10001" data-cropselx1="0" /></p>
      <p data-wx-fmt-role="img-caption" style="text-align: center; font-size: 12px; color: #888888;">图注文字</p>
      <p>普通正文段落</p>
    `;
    const formatted = formatArticleHtml(raw, { ...defaultRules, firstLineIndent: true });
    expect(formatted).toContain('data-imgfileid="10001"');
    expect(formatted).toContain('data-cropselx1="0"');
    expect(formatted).toContain('text-align: center; font-size: 12px');
    // Image-only <p> must NOT receive text-indent: 2em
    expect(formatted).not.toMatch(/<p[^>]*text-indent:\s*2em[^>]*>\s*<img/i);
    expect(formatted).toMatch(/<p[^>]*text-indent:\s*2em[^>]*>普通正文段落<\/p>/);
  });

  it('clears formatting while preserving WeChat image data-* attributes', () => {
    const raw = `
      <p style="font-family: SimSun; color: red; background: #ff0;">正文内容</p>
      <img src="https://mmbiz.qpic.cn/demo.png" data-src="https://mmbiz.qpic.cn/demo.png" data-ratio="0.75" data-w="1080" style="border: 5px solid red;" />
    `;
    const cleared = clearArticleFormatting(raw);
    expect(cleared).not.toMatch(/font-family/i);
    expect(cleared).toContain('data-src="https://mmbiz.qpic.cn/demo.png"');
    expect(cleared).toContain('data-ratio="0.75"');
    expect(cleared).toContain('data-w="1080"');
  });

  it('replaces old theme color and derived tints with new theme color', () => {
    const html = BUILT_IN_STYLE_TEMPLATES[0]!.render({
      content: '标题',
      primaryColor: '#07C160',
    });
    const replaced = replaceArticleThemeColor(html, '#07C160', '#2B5B84');
    expect(replaced).toContain('#2B5B84');
    expect(replaced).not.toContain('#07C160');
  });
});

describe('Phase 1: EditorBridge helpers', () => {
  it('attaches data-pm-slice="0 0 []" to outermost block element', () => {
    const html = '<section style="margin: 16px 0;"><p>Hello</p></section>';
    const sliced = attachPmSliceAttribute(html);
    expect(sliced).toContain('data-pm-slice="0 0 []"');
  });

  it('extracts safe inline selection while stripping <span leaf> and data-pm-slice', () => {
    const rawSelection =
      '<p data-pm-slice="1 1 []"><span leaf="">重点<strong>加粗</strong>与<span style="color: #07C160; font-family: Arial;">绿色</span></span></p>';
    const inline = extractSafeInlineSelection(rawSelection);
    expect(inline).toContain('<strong>加粗</strong>');
    expect(inline).toContain('color: #07C160');
    expect(inline).not.toContain('leaf');
    expect(inline).not.toContain('data-pm-slice');
    expect(inline).not.toContain('font-family');
  });

  it('finds the main body ProseMirror editor and strictly skips title/author ProseMirror fields', () => {
    const mockDoc = new DOMParser().parseFromString(
      `
      <div id="js_editor">
        <div class="title_box"><div class="ProseMirror" contenteditable="true" data-placeholder="请在这里输入标题"></div></div>
        <div class="author_box"><div class="ProseMirror" contenteditable="true" data-placeholder="请输入作者"></div></div>
        <div class="rich_media_area"><div id="real_body" class="ProseMirror" contenteditable="true"><p>正文</p></div></div>
      </div>
      `,
      'text/html',
    );
    const bodyEl = findWeChatBodyEditor(mockDoc);
    expect(bodyEl).not.toBeNull();
    expect(bodyEl?.id).toBe('real_body');
  });
});

describe('Phase 1: Local storage & JSON export/import', () => {
  beforeEach(() => {
    __resetMemoryStoreForTests();
  });

  it('exports and imports JSON in merge and overwrite modes with zod validation', async () => {
    await updateUserSettings({ primaryColor: '#2B5B84', drawerWidth: 400 });
    const exported = await exportConfigJson();

    __resetMemoryStoreForTests();
    const initial = await loadStorageData();
    expect(initial.userSettings.primaryColor).toBe('#07C160');

    const imported = await importConfigJson(exported, 'overwrite');
    expect(imported.userSettings.primaryColor).toBe('#2B5B84');
    expect(imported.userSettings.drawerWidth).toBe(400);

    await expect(importConfigJson('{ invalid json', 'merge')).rejects.toThrow();
  });
});

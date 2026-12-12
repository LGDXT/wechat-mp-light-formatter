import { describe, expect, it } from 'vitest';
import { BUILT_IN_SVG_TEMPLATES } from '../src/templates/svg/builtInSvgTemplates';
import { getDefaultSvgValues } from '../src/templates/svg/types';
import { checkWeChatCompliance, sanitizeForWeChat } from '../src/utils/sanitizer';

describe('Phase 2: Parametric SVG Interactive Templates', () => {
  it('provides 5 original built-in SVG interactive templates across all 5 categories', () => {
    expect(BUILT_IN_SVG_TEMPLATES.length).toBe(5);
    const categories = new Set(BUILT_IN_SVG_TEMPLATES.map((t) => t.category));
    expect(categories).toEqual(new Set(['expand', 'gallery', 'switch', 'scroll', 'tabs']));
  });

  it('all 5 SVG templates pass WeChat compliance and preserve SMIL touchstart; click triggers', () => {
    for (const tpl of BUILT_IN_SVG_TEMPLATES) {
      const defaults = getDefaultSvgValues(tpl);
      const rawHtml = tpl.renderSvgHtml(defaults, '#2B5B84');
      const sanitized = sanitizeForWeChat(rawHtml, { allowSvg: true });
      const issues = checkWeChatCompliance(sanitized).filter((i) => i.severity === 'error');
      expect(issues, `SVG template ${tpl.id} failed compliance`).toEqual([]);

      // Interactive SMIL templates must preserve <animate> with touchstart; click
      if (tpl.category === 'expand' || tpl.category === 'switch' || tpl.category === 'tabs') {
        expect(sanitized).toContain('<animate');
        expect(sanitized).toContain('touchstart; click');
        expect(sanitized).toContain('data-ignore-width');
      }
      if (tpl.category === 'gallery') {
        expect(sanitized).toContain('data-ignore-width');
      }
    }
  });

  it('escapes user text inputs and rejects non-WeChat external image URLs in gallery/flip templates', () => {
    const expand = BUILT_IN_SVG_TEMPLATES.find((t) => t.id === 'svg-click-expand')!;
    const xssOutput = sanitizeForWeChat(
      expand.renderSvgHtml(
        {
          coverTitle: '<script>alert(1)</script>点击查看',
          hiddenBody: '答案内容<img src=x onerror=alert(1)>',
        },
        '#07C160',
      ),
    );
    expect(xssOutput).not.toContain('<script>');
    expect(xssOutput).not.toContain('<img ');
    const parsedDoc = new DOMParser().parseFromString(xssOutput, 'text/html');
    expect(parsedDoc.querySelector('script')).toBeNull();
    expect(parsedDoc.querySelector('img')).toBeNull();
    expect(parsedDoc.querySelector('[onerror]')).toBeNull();

    const gallery = BUILT_IN_SVG_TEMPLATES.find((t) => t.id === 'svg-horizontal-gallery')!;
    const galleryOutput = sanitizeForWeChat(
      gallery.renderSvgHtml(
        {
          images: [
            'https://mmbiz.qpic.cn/mmbiz_png/valid1/640',
            'https://evil.example.com/blocked.png',
          ],
          captions: '合法微信图\n非法外链图',
        },
        '#07C160',
      ),
    );
    expect(galleryOutput).toContain('https://mmbiz.qpic.cn/mmbiz_png/valid1/640');
    expect(galleryOutput).not.toContain('https://evil.example.com/blocked.png');
  });
});

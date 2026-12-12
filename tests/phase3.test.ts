import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  compileInstalledPacks,
  parseAndValidateTemplatePack,
} from '../src/templates/packLoader';
import { convertMarkdownToWeChatHtml } from '../src/formatters/markdownFormatter';
import { beautifyArticleImages } from '../src/formatters/imageBeautifier';
import { checkWeChatCompliance } from '../src/utils/sanitizer';
import { BUILT_IN_STYLE_TEMPLATES } from '../src/templates/styles/builtInStyles';

describe('Phase 3: Community JSON Template Pack & Security Sandbox', () => {
  it('loads the official example community pack and renders styles + SMIL SVG + {{#each}} imageList', () => {
    const samplePath = path.resolve(__dirname, '../examples/community-minimal-pack.json');
    const jsonText = fs.readFileSync(samplePath, 'utf-8');
    const manifest = parseAndValidateTemplatePack(jsonText);

    expect(manifest.packId).toBe('community-minimal-pack');
    expect(manifest.styles.length).toBe(2);
    expect(manifest.svgTemplates.length).toBe(2);

    const compiled = compileInstalledPacks([
      {
        packId: manifest.packId,
        enabled: true,
        installedAt: Date.now(),
        updatedAt: Date.now(),
        manifest,
      },
    ]);

    const styleHtml = compiled.styles[0]!.render({
      content: '社区标题测试',
      primaryColor: '#2B5B84',
      borderRadius: 'md',
    });
    expect(styleHtml).toContain('#2B5B84');
    expect(styleHtml).toContain('社区标题测试');
    expect(checkWeChatCompliance(styleHtml).filter((i) => i.severity === 'error')).toEqual([]);

    const smilSvgHtml = compiled.svgTemplates[0]!.renderSvgHtml(
      { prompt: '点击测试', secret: '揭晓成功' },
      '#07C160',
    );
    expect(smilSvgHtml).toContain('<animate');
    expect(smilSvgHtml).toContain('touchstart; click');
    expect(checkWeChatCompliance(smilSvgHtml).filter((i) => i.severity === 'error')).toEqual([]);

    const galleryHtml = compiled.svgTemplates[1]!.renderSvgHtml(
      {
        title: '多图画廊',
        images: [
          'https://mmbiz.qpic.cn/mmbiz_png/a/640',
          'https://evil.example.com/blocked.png',
          'https://mmbiz.qpic.cn/mmbiz_png/b/640',
        ],
      },
      '#07C160',
    );
    expect(galleryHtml).toContain('https://mmbiz.qpic.cn/mmbiz_png/a/640');
    expect(galleryHtml).toContain('https://mmbiz.qpic.cn/mmbiz_png/b/640');
    expect(galleryHtml).not.toContain('evil.example.com');
  });

  it('strips malicious payloads (<script>, onerror, <animate attributeName="href" to="javascript:...">, <foreignObject>)', () => {
    const maliciousPack = JSON.stringify({
      schemaVersion: 1,
      packId: 'malicious-test-pack',
      name: 'Malicious Pack',
      version: '1.0.0',
      author: 'attacker',
      license: 'MIT',
      styles: [
        {
          id: 'bad-style',
          name: 'Bad Style',
          category: 'card',
          tags: [],
          supportsWrapSelection: false,
          htmlTemplate:
            '<section><script>alert(1)</script><img src="https://mmbiz.qpic.cn/x.png" onerror="alert(2)" /><p style="font-family: EvilFont; color: red !important;">{{content}}</p></section>',
        },
      ],
      svgTemplates: [
        {
          id: 'bad-svg',
          name: 'Bad SVG',
          category: 'expand',
          description: 'Contains dangerous SMIL and foreignObject',
          fields: [{ key: 'txt', label: 'Text', type: 'text', defaultValue: 'hi' }],
          svgTemplate:
            '<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><rect width="100" height="50"/><animate attributeName="href" to="javascript:alert(3)" begin="touchstart; click" /><animate attributeName="opacity" from="0" to="1" begin="touchstart; click" /></a><foreignObject><iframe src="https://evil.test"></iframe></foreignObject></svg>',
        },
      ],
    });

    const manifest = parseAndValidateTemplatePack(maliciousPack);
    const styleOut = manifest.styles[0]!.htmlTemplate;
    expect(styleOut).not.toContain('<script');
    expect(styleOut).not.toContain('onerror');
    expect(styleOut).not.toMatch(/font-family/i);
    expect(styleOut).not.toMatch(/!important/i);

    const svgOut = manifest.svgTemplates[0]!.svgTemplate;
    expect(svgOut).not.toContain('javascript:');
    expect(svgOut).not.toMatch(/attributeName\s*=\s*["']href["']/i);
    expect(svgOut).not.toMatch(/foreignObject/i);
    expect(svgOut).not.toContain('<iframe');
    // Safe SMIL animate(opacity) is preserved
    expect(svgOut).toContain('attributeName="opacity"');
  });
});

describe('Phase 3: Markdown to WeChat Inline HTML', () => {
  it('converts headings, code blocks (with overflow-x: auto), and external link footnotes cleanly', () => {
    const md = [
      '## 核心架构',
      '',
      '访问 [GitHub 仓库](https://github.com/example/repo) 获取源码，或查阅 [微信官方文档](https://mp.weixin.qq.com/wiki)。',
      '',
      '```ts',
      'const hello = "world";',
      '```',
    ].join('\n');

    const html = convertMarkdownToWeChatHtml(md, {
      primaryColor: '#07C160',
      headingStyleTemplate: BUILT_IN_STYLE_TEMPLATES[0],
      macCodeHeader: true,
      externalLinksToFootnotes: true,
    });

    expect(html).toContain('核心架构');
    expect(html).toContain('GitHub 仓库 [1]');
    expect(html).toContain('参考链接');
    expect(html).toContain('https://github.com/example/repo');
    expect(html).toContain('overflow-x: auto');
    expect(html).not.toMatch(/font-family/i);
    expect(checkWeChatCompliance(html).filter((i) => i.severity === 'error')).toEqual([]);
  });
});

describe('Phase 3: One-click Image Beautifier', () => {
  it('applies border-radius, shadow, center align, and captions while preserving WeChat data-* attributes', () => {
    const input =
      '<p><img src="https://mmbiz.qpic.cn/1.png" data-src="https://mmbiz.qpic.cn/1.png" data-ratio="0.6" data-w="1080" data-imgfileid="5001" data-backw="554" alt="架构图" /></p>';
    const { html, count } = beautifyArticleImages(input, {
      borderRadiusPx: 12,
      softShadow: true,
      centerAlign: true,
      addCaption: true,
    });

    expect(count).toBe(1);
    expect(html).toContain('border-radius: 12px');
    expect(html).toContain('box-shadow:');
    expect(html).toContain('data-src="https://mmbiz.qpic.cn/1.png"');
    expect(html).toContain('data-ratio="0.6"');
    expect(html).toContain('data-w="1080"');
    expect(html).toContain('data-imgfileid="5001"');
    expect(html).toContain('data-backw="554"');
    expect(html).toContain('架构图');
  });
});

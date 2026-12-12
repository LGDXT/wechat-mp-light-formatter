import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import { normalizeHex, tintHex } from '../utils/color';
import { escapeHtml, sanitizeForWeChat } from '../utils/sanitizer';
import type { StyleTemplate } from '../templates/styles/types';

export interface MarkdownConvertOptions {
  primaryColor: string;
  headingStyleTemplate?: StyleTemplate;
  macCodeHeader?: boolean;
  externalLinksToFootnotes?: boolean;
}

const HLJS_INLINE_COLORS: Record<string, string> = {
  'hljs-keyword': '#C678DD',
  'hljs-built_in': '#E5C07B',
  'hljs-type': '#E5C07B',
  'hljs-literal': '#D19A66',
  'hljs-number': '#D19A66',
  'hljs-string': '#98C379',
  'hljs-regexp': '#98C379',
  'hljs-title': '#61AFEF',
  'hljs-section': '#61AFEF',
  'hljs-attr': '#D19A66',
  'hljs-attribute': '#D19A66',
  'hljs-comment': '#7F848E',
  'hljs-meta': '#61AFEF',
  'hljs-variable': '#E06C75',
  'hljs-params': '#ABB2BF',
  'hljs-symbol': '#56B6C2',
};

function inlineHighlightClasses(highlightedHtml: string): string {
  return highlightedHtml.replace(/<span class="([^"]+)">/g, (_m, clsList: string) => {
    const classes = clsList.split(/\s+/);
    for (const cls of classes) {
      const color = HLJS_INLINE_COLORS[cls];
      if (color) {
        return `<span style="color: ${color};">`;
      }
    }
    return '<span>';
  });
}

function renderCodeBlock(code: string, lang: string, macHeader: boolean): string {
  let highlighted: string;
  if (lang && hljs.getLanguage(lang)) {
    highlighted = inlineHighlightClasses(
      hljs.highlight(code, { language: lang, ignoreIllegals: true }).value,
    );
  } else {
    highlighted = escapeHtml(code);
  }

  const headerHtml = macHeader
    ? `<section style="display: flex; align-items: center; gap: 6px; padding: 8px 12px; background-color: #21252B; border-bottom: 1px solid #30363D;"><span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background-color: #FF5F56;"></span><span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background-color: #FFBD2E;"></span><span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background-color: #27C93F;"></span>${
        lang
          ? `<span style="margin-left: auto; font-size: 11px; color: #8B949E;">${escapeHtml(lang)}</span>`
          : ''
      }</section>`
    : '';

  // Explicitly include overflow-x: auto on <pre> per WeChat article structure spec
  return `<section data-wx-fmt-block="code" style="margin: 16px 0; border-radius: 8px; overflow: hidden; background-color: #282C34; box-sizing: border-box;">${headerHtml}<pre style="margin: 0; padding: 12px 14px; overflow-x: auto; -webkit-overflow-scrolling: touch; font-size: 13px; line-height: 1.65; color: #ABB2BF; white-space: pre; box-sizing: border-box;"><code style="color: #ABB2BF; background: transparent;">${highlighted}</code></pre></section>`;
}

/**
 * Convert Markdown to WeChat-compliant inline HTML:
 * - Inline styles only (no external CSS, no font-family, no !important)
 * - Code blocks with highlight.js inline colors and mandatory overflow-x: auto
 * - Optional external links auto-conversion to end-of-article footnotes
 */
export function convertMarkdownToWeChatHtml(
  markdown: string,
  options: MarkdownConvertOptions,
): string {
  if (!markdown.trim()) return '';

  const color = normalizeHex(options.primaryColor);
  const softBg = tintHex(color, 0.94);
  const borderTint = tintHex(color, 0.65);
  const macHeader = options.macCodeHeader ?? true;
  const toFootnotes = options.externalLinksToFootnotes ?? true;

  const md = new MarkdownIt({
    html: false,
    linkify: true,
    breaks: true,
  });

  const rawHtml = md.render(markdown);
  if (typeof DOMParser === 'undefined') {
    return sanitizeForWeChat(rawHtml);
  }

  const doc = new DOMParser().parseFromString(`<div id="__wx_md_root">${rawHtml}</div>`, 'text/html');
  const root = doc.getElementById('__wx_md_root');
  if (!root) return '';

  // 1. Replace <pre><code> blocks with inline-highlighted WeChat code blocks
  const preBlocks = Array.from(root.querySelectorAll('pre'));
  for (const pre of preBlocks) {
    const codeEl = pre.querySelector('code');
    const codeText = codeEl?.textContent ?? pre.textContent ?? '';
    const langMatch = (codeEl?.getAttribute('class') ?? '').match(/language-([a-zA-Z0-9_-]+)/);
    const lang = langMatch?.[1] ?? '';
    const wrapper = doc.createElement('div');
    wrapper.innerHTML = renderCodeBlock(codeText.replace(/\n$/, ''), lang, macHeader);
    if (wrapper.firstElementChild) {
      pre.replaceWith(wrapper.firstElementChild);
    }
  }

  // 2. Convert external links to end-of-article footnotes
  const footnotes: { index: number; text: string; url: string }[] = [];
  const links = Array.from(root.querySelectorAll('a'));
  for (const a of links) {
    const href = (a.getAttribute('href') ?? '').trim();
    const label = (a.textContent ?? '').trim() || href;
    const isWeChatMp = /^https:\/\/mp\.weixin\.qq\.com\//i.test(href);

    if (isWeChatMp) {
      a.setAttribute('style', `color: ${color}; text-decoration: underline;`);
      continue;
    }

    if (toFootnotes && /^https?:\/\//i.test(href)) {
      let existing = footnotes.find((f) => f.url === href);
      if (!existing) {
        existing = { index: footnotes.length + 1, text: label, url: href };
        footnotes.push(existing);
      }
      const span = doc.createElement('span');
      span.setAttribute('style', `color: ${color}; font-weight: 500;`);
      span.textContent = `${label} [${existing.index}]`;
      a.replaceWith(span);
    } else {
      const span = doc.createElement('span');
      span.setAttribute('style', `color: ${color};`);
      span.textContent = label;
      a.replaceWith(span);
    }
  }

  // 3. Style headings
  for (const h1 of Array.from(root.querySelectorAll('h1'))) {
    const sec = doc.createElement('section');
    sec.setAttribute('data-wx-fmt-block', 'style');
    sec.setAttribute(
      'style',
      `margin: 24px 0 14px; text-align: center; font-size: 20px; font-weight: 700; color: ${color}; line-height: 1.45;`,
    );
    sec.innerHTML = h1.innerHTML;
    h1.replaceWith(sec);
  }

  for (const h2 of Array.from(root.querySelectorAll('h2'))) {
    if (options.headingStyleTemplate) {
      const wrapper = doc.createElement('div');
      wrapper.innerHTML = options.headingStyleTemplate.render({
        content: h2.innerHTML,
        primaryColor: color,
        borderRadius: 'sm',
        surfaceTone: 'subtle',
      });
      if (wrapper.firstElementChild) {
        h2.replaceWith(wrapper.firstElementChild);
        continue;
      }
    }
    const sec = doc.createElement('section');
    sec.setAttribute('data-wx-fmt-block', 'style');
    sec.setAttribute(
      'style',
      `margin: 22px 0 12px; padding: 5px 12px; border-left: 4px solid ${color}; background-color: ${softBg}; font-size: 17px; font-weight: 700; color: #222222; line-height: 1.5;`,
    );
    sec.innerHTML = h2.innerHTML;
    h2.replaceWith(sec);
  }

  for (const h3 of Array.from(root.querySelectorAll('h3, h4'))) {
    const p = doc.createElement('p');
    p.setAttribute(
      'style',
      `margin: 18px 0 10px; font-size: 15px; font-weight: 700; color: ${color}; line-height: 1.5;`,
    );
    p.innerHTML = h3.innerHTML;
    h3.replaceWith(p);
  }

  // 4. Style blockquotes
  for (const bq of Array.from(root.querySelectorAll('blockquote'))) {
    const sec = doc.createElement('section');
    sec.setAttribute('data-wx-fmt-block', 'style');
    sec.setAttribute(
      'style',
      `margin: 16px 0; padding: 12px 14px; border-left: 3px solid ${color}; background-color: ${softBg}; border-radius: 0 6px 6px 0; font-size: 14px; line-height: 1.75; color: #555555;`,
    );
    sec.innerHTML = bq.innerHTML;
    bq.replaceWith(sec);
  }

  // 5. Style lists
  for (const list of Array.from(root.querySelectorAll('ul, ol'))) {
    list.setAttribute('style', 'margin: 0 0 16px; padding-left: 22px; color: #3F3F3F;');
  }
  for (const li of Array.from(root.querySelectorAll('li'))) {
    li.setAttribute('style', 'margin: 4px 0; font-size: 15px; line-height: 1.75; color: #3F3F3F;');
  }

  // 6. Style tables
  for (const table of Array.from(root.querySelectorAll('table'))) {
    table.setAttribute(
      'style',
      `width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; border: 1px solid ${borderTint};`,
    );
  }
  for (const th of Array.from(root.querySelectorAll('th'))) {
    th.setAttribute(
      'style',
      `padding: 8px 10px; background-color: ${softBg}; border: 1px solid ${borderTint}; color: ${color}; font-weight: 700; text-align: left;`,
    );
  }
  for (const td of Array.from(root.querySelectorAll('td'))) {
    td.setAttribute(
      'style',
      `padding: 8px 10px; border: 1px solid #E5E7EB; color: #3F3F3F; line-height: 1.6;`,
    );
  }

  // 7. Style inline <code> (not inside <pre>)
  for (const code of Array.from(root.querySelectorAll('code'))) {
    if (code.closest('pre')) continue;
    code.setAttribute(
      'style',
      `padding: 2px 5px; margin: 0 2px; background-color: ${softBg}; color: ${color}; border-radius: 4px; font-size: 13px;`,
    );
  }

  // 8. Style body paragraphs
  for (const p of Array.from(root.querySelectorAll('p'))) {
    if (p.closest('[data-wx-fmt-block]')) continue;
    if (!p.getAttribute('style')) {
      p.setAttribute(
        'style',
        'margin: 0 0 16px; font-size: 15px; line-height: 1.75; letter-spacing: 0.5px; color: #3F3F3F; text-align: justify;',
      );
    }
  }

  // 9. Append footnotes block if any external links were converted
  if (footnotes.length > 0) {
    const fnSection = doc.createElement('section');
    fnSection.setAttribute('data-wx-fmt-block', 'footnotes');
    fnSection.setAttribute(
      'style',
      `margin: 24px 0 12px; padding: 12px 14px; background-color: ${softBg}; border-radius: 8px; border-top: 2px solid ${color};`,
    );
    const itemsHtml = footnotes
      .map(
        (fn) =>
          `<p style="margin: 4px 0; font-size: 12px; line-height: 1.6; color: #555555; word-break: break-all;">[${fn.index}] ${escapeHtml(fn.text)}: ${escapeHtml(fn.url)}</p>`,
      )
      .join('');
    fnSection.innerHTML = `<p style="margin: 0 0 6px; font-size: 13px; font-weight: 700; color: ${color};">参考链接</p>${itemsHtml}`;
    root.appendChild(fnSection);
  }

  return sanitizeForWeChat(`<section style="box-sizing: border-box;">${root.innerHTML}</section>`, {
    allowSvg: true,
    stripWeChatInternalAttrs: true,
  });
}

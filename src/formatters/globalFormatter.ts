import type { FormatRuleConfig } from '../storage/schema';
import { colorDistance, normalizeHex, tintHex } from '../utils/color';
import { sanitizeForWeChat, sanitizeInlineStyle } from '../utils/sanitizer';

const URL_REGEX = /https?:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+/gi;

/**
 * Add spaces between CJK characters and Latin letters/digits (Pangu spacing),
 * while skipping URLs.
 */
export function applyPanguToText(text: string): string {
  if (!text) return text;

  const placeholders: string[] = [];
  const masked = text.replace(URL_REGEX, (match) => {
    const idx = placeholders.length;
    placeholders.push(match);
    return `WXURLTOKEN${idx}END`;
  });

  // CJK Unicode range: \u4e00-\u9fff, \u3400-\u4dbf
  let result = masked
    .replace(/([\u4e00-\u9fff\u3400-\u4dbf])([A-Za-z0-9])/g, '$1 $2')
    .replace(/([A-Za-z0-9])([\u4e00-\u9fff\u3400-\u4dbf])/g, '$1 $2');

  // Restore URLs
  result = result.replace(/WXURLTOKEN(\d+)END/g, (_m, idxStr) => {
    return placeholders[Number(idxStr)] ?? '';
  });

  return result;
}

function isProtectedNode(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === 'svg' || tag === 'pre' || tag === 'code') return true;
  if (el.hasAttribute('data-wx-fmt-block') || el.hasAttribute('data-wx-fmt-svg')) return true;
  return false;
}

function walkTextNodes(root: Element, transform: (text: string) => string): void {
  const walker = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const current = node.nodeValue ?? '';
      const next = transform(current);
      if (next !== current) {
        node.nodeValue = next;
      }
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === 'pre' || tag === 'code' || tag === 'svg' || tag === 'script' || tag === 'style') {
        return;
      }
      for (const child of Array.from(el.childNodes)) {
        walker(child);
      }
    }
  };
  walker(root);
}

function isEmptyParagraph(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag !== 'p' && tag !== 'div') return false;
  if (el.querySelector('img, svg, iframe, video, hr, table')) return false;
  const text = (el.textContent ?? '').replace(/[\u00a0\u200b\s]/g, '');
  return text.length === 0;
}

/**
 * Global one-click formatter for WeChat MP articles.
 * Protects <svg>, <pre>/<code>, and custom formatted style cards (`data-wx-fmt-block`).
 */
export function formatArticleHtml(rawHtml: string, rules: FormatRuleConfig): string {
  if (!rawHtml.trim() || typeof DOMParser === 'undefined') return rawHtml;

  const doc = new DOMParser().parseFromString(`<div id="__wx_fmt_root">${rawHtml}</div>`, 'text/html');
  const root = doc.getElementById('__wx_fmt_root');
  if (!root) return rawHtml;

  // 1. Clean external messy styles (Word/Feishu/Notion) & forbidden font-family
  if (rules.clearExternalStyles) {
    const allElements = Array.from(root.querySelectorAll('*'));
    for (const el of allElements) {
      if (el.closest('svg, pre, code, [data-wx-fmt-block], [data-wx-fmt-svg]')) continue;
      el.removeAttribute('class');
      const style = el.getAttribute('style');
      if (style) {
        // Strip external background-color, font-family, mso-* properties
        const kept = style
          .split(';')
          .map((d) => d.trim())
          .filter(Boolean)
          .filter((decl) => {
            const prop = decl.split(':')[0]?.trim().toLowerCase() ?? '';
            if (
              prop === 'font-family' ||
              prop === 'background' ||
              prop === 'background-color' ||
              prop.startsWith('mso-')
            ) {
              return false;
            }
            return true;
          })
          .join('; ');
        const safe = sanitizeInlineStyle(kept, el.tagName);
        if (safe) {
          el.setAttribute('style', safe);
        } else {
          el.removeAttribute('style');
        }
      }
    }
  }

  // 2. Clean consecutive empty paragraphs & trim leading/trailing whitespace
  if (rules.cleanEmptyLines) {
    const children = Array.from(root.children);
    let prevEmpty = false;
    for (const child of children) {
      if (isProtectedNode(child)) {
        prevEmpty = false;
        continue;
      }
      if (isEmptyParagraph(child)) {
        if (prevEmpty) {
          child.remove();
        } else {
          // Remove redundant empty paragraphs altogether when paragraphSpacing handles vertical rhythm
          child.remove();
          prevEmpty = true;
        }
      } else {
        prevEmpty = false;
      }
    }
  }

  // 3. Apply Pangu spacing & whitespace trim to text nodes outside code/svg
  if (rules.panguSpacing || rules.trimWhitespace) {
    walkTextNodes(root, (text) => {
      let next = text;
      if (rules.panguSpacing) {
        next = applyPanguToText(next);
      }
      return next;
    });
  }

  // 4. Format regular body paragraphs (skipping protected blocks, image-only paragraphs, and captions)
  const paragraphs = Array.from(root.querySelectorAll('p'));
  for (const p of paragraphs) {
    if (p.closest('svg, pre, code, [data-wx-fmt-block], [data-wx-fmt-svg], blockquote')) continue;
    if (p.getAttribute('data-wx-fmt-role') === 'img-caption') continue;

    // Do not apply text-indent or justify to image-only paragraphs (would shift images off-center)
    const hasImage = Boolean(p.querySelector('img'));
    const textOnly = (p.textContent ?? '').replace(/[\u00a0\u200b\s]/g, '');
    if (hasImage && textOnly.length === 0) {
      continue;
    }

    if (rules.trimWhitespace && p.firstChild?.nodeType === Node.TEXT_NODE) {
      p.firstChild.nodeValue = (p.firstChild.nodeValue ?? '').replace(/^[\t ]+/, '');
    }
    if (rules.trimWhitespace && p.lastChild?.nodeType === Node.TEXT_NODE) {
      p.lastChild.nodeValue = (p.lastChild.nodeValue ?? '').replace(/[\t ]+$/, '');
    }

    const styles: string[] = [
      `font-size: ${rules.fontSize}px`,
      `line-height: ${rules.lineHeight}`,
      `letter-spacing: ${rules.letterSpacing}px`,
      `margin-top: 0`,
      `margin-bottom: ${rules.paragraphSpacing}px`,
      `color: ${rules.textColor}`,
    ];
    if (rules.justify) {
      styles.push('text-align: justify');
    }
    if (rules.firstLineIndent) {
      styles.push('text-indent: 2em');
    }

    p.setAttribute('style', styles.join('; '));
  }

  return sanitizeForWeChat(root.innerHTML, {
    allowSvg: true,
    stripWeChatInternalAttrs: false,
    preserveWeChatDataAttrs: true,
  });
}

/**
 * One-click clear formatting: strips inline styles, font-family, messy classes,
 * while preserving text structure, images (and their WeChat data-* attributes), and SVG blocks.
 */
export function clearArticleFormatting(rawHtml: string): string {
  if (!rawHtml.trim() || typeof DOMParser === 'undefined') return rawHtml;

  const doc = new DOMParser().parseFromString(`<div id="__wx_clear_root">${rawHtml}</div>`, 'text/html');
  const root = doc.getElementById('__wx_clear_root');
  if (!root) return rawHtml;

  const elements = Array.from(root.querySelectorAll('*'));
  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'img') {
      // Preserve data-src, data-ratio, data-w, src; only strip messy styles
      el.removeAttribute('class');
      el.setAttribute('style', 'max-width: 100%; height: auto;');
      continue;
    }
    if (el.closest('svg')) continue;
    el.removeAttribute('style');
    el.removeAttribute('class');
    el.removeAttribute('data-wx-fmt-block');
    el.removeAttribute('data-wx-fmt-role');
  }

  return sanitizeForWeChat(root.innerHTML, {
    allowSvg: true,
    stripWeChatInternalAttrs: true,
    preserveWeChatDataAttrs: true,
  });
}

/**
 * Replace primary theme color across the article HTML by matching:
 * 1. Exact hex / rgb occurrences of `oldColor`
 * 2. Soft tints derived from `oldColor` (e.g., 92% white tint backgrounds)
 * 3. Optional `data-wx-fmt-role="primary"` markers
 */
export function replaceArticleThemeColor(
  rawHtml: string,
  oldColor: string,
  newColor: string,
): string {
  const fromHex = normalizeHex(oldColor);
  const toHex = normalizeHex(newColor);
  if (fromHex === toHex || !rawHtml.trim()) return rawHtml;

  const oldTintLight = tintHex(fromHex, 0.92);
  const oldTintBorder = tintHex(fromHex, 0.65);
  const newTintLight = tintHex(toHex, 0.92);
  const newTintBorder = tintHex(toHex, 0.65);

  const colorTokenRegex = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)/gi;

  return rawHtml.replace(colorTokenRegex, (match) => {
    const normalized = normalizeHex(match, '');
    if (!normalized) return match;

    if (colorDistance(normalized, fromHex) <= 18) {
      return toHex;
    }
    if (colorDistance(normalized, oldTintBorder) <= 18) {
      return newTintBorder;
    }
    if (colorDistance(normalized, oldTintLight) <= 14) {
      return newTintLight;
    }
    return match;
  });
}

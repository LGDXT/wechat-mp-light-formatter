import { escapeHtml, sanitizeForWeChat } from '../utils/sanitizer';

export interface ImageBeautifyOptions {
  borderRadiusPx: 0 | 6 | 12;
  softShadow: boolean;
  centerAlign: boolean;
  addCaption: boolean;
  captionPlaceholder?: string;
}

function mergeInlineStyle(existing: string, updates: Record<string, string | null>): string {
  const map = new Map<string, string>();
  for (const decl of existing.split(';')) {
    const trimmed = decl.trim();
    if (!trimmed) continue;
    const idx = trimmed.indexOf(':');
    if (idx === -1) continue;
    const prop = trimmed.slice(0, idx).trim().toLowerCase();
    const val = trimmed.slice(idx + 1).trim();
    if (prop && val) map.set(prop, val);
  }

  for (const [k, v] of Object.entries(updates)) {
    if (v === null) {
      map.delete(k);
    } else {
      map.set(k, v);
    }
  }

  return Array.from(map.entries())
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');
}

/**
 * Incrementally beautify all <img> elements in article HTML:
 * - Updates only safe inline style properties (border-radius, box-shadow, display, margin)
 * - Strictly preserves WeChat's original `data-src`, `data-ratio`, `data-w`, `data-type`, `data-s` attributes
 * - Optionally adds a uniform gray caption below each image that lacks one
 */
export function beautifyArticleImages(
  rawHtml: string,
  options: ImageBeautifyOptions,
): { html: string; count: number } {
  if (!rawHtml.trim() || typeof DOMParser === 'undefined') {
    return { html: rawHtml, count: 0 };
  }

  const doc = new DOMParser().parseFromString(`<div id="__wx_img_root">${rawHtml}</div>`, 'text/html');
  const root = doc.getElementById('__wx_img_root');
  if (!root) return { html: rawHtml, count: 0 };

  const imgs = Array.from(root.querySelectorAll('img'));
  let count = 0;

  for (const img of imgs) {
    if (img.closest('svg')) continue;
    count++;

    const currentStyle = img.getAttribute('style') ?? '';
    const nextStyle = mergeInlineStyle(currentStyle, {
      'border-radius': `${options.borderRadiusPx}px`,
      'box-shadow': options.softShadow ? '0 4px 14px rgba(0, 0, 0, 0.08)' : null,
      display: options.centerAlign ? 'block' : null,
      margin: options.centerAlign ? '10px auto' : null,
      'max-width': '100%',
      height: 'auto',
    });

    img.setAttribute('style', nextStyle);

    if (options.addCaption) {
      const parent = img.parentElement;
      const nextSibling = img.nextElementSibling;
      const alreadyHasCaption =
        nextSibling?.getAttribute('data-wx-fmt-role') === 'img-caption' ||
        parent?.nextElementSibling?.getAttribute('data-wx-fmt-role') === 'img-caption';

      if (!alreadyHasCaption) {
        const captionText =
          img.getAttribute('alt')?.trim() ||
          options.captionPlaceholder?.trim() ||
          `▲ 图 ${count} 说明文字`;
        const captionEl = doc.createElement('p');
        captionEl.setAttribute('data-wx-fmt-role', 'img-caption');
        captionEl.setAttribute(
          'style',
          'margin: 6px 0 14px; text-align: center; font-size: 12px; line-height: 1.5; color: #888888;',
        );
        captionEl.textContent = escapeHtml(captionText).replace(/&amp;/g, '&');
        // Insert right after the image's containing <p> if wrapped in <p>, otherwise right after <img>
        if (parent && parent.tagName.toLowerCase() === 'p') {
          parent.insertAdjacentElement('afterend', captionEl);
        } else {
          img.insertAdjacentElement('afterend', captionEl);
        }
      }
    }
  }

  return {
    html: sanitizeForWeChat(root.innerHTML, {
      allowSvg: true,
      stripWeChatInternalAttrs: false,
      preserveWeChatDataAttrs: true,
    }),
    count,
  };
}

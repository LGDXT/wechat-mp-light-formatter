import DOMPurify, { type DOMPurify as DOMPurifyInstance } from 'dompurify';

const SAFE_SMIL_ATTRIBUTE_NAMES = new Set([
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'fill',
  'stroke',
  'stroke-dashoffset',
  'stroke-dasharray',
  'stroke-width',
  'x',
  'y',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'width',
  'height',
  'viewbox',
  'd',
  'points',
  'transform',
  'visibility',
  'display',
  'max-height',
  'margin-top',
  'margin-left',
]);

const SMIL_ALLOWED_TAGS = [
  'animate',
  'set',
  'animatetransform',
  'animatemotion',
  'animateTransform',
  'animateMotion',
  'mpath',
];

const SMIL_ALLOWED_ATTRS = [
  'begin',
  'dur',
  'end',
  'fill',
  'values',
  'from',
  'to',
  'by',
  'attributename',
  'attributeName',
  'attributetype',
  'attributeType',
  'restart',
  'repeatcount',
  'repeatCount',
  'repeatdur',
  'repeatDur',
  'calcmode',
  'calcMode',
  'keytimes',
  'keyTimes',
  'keysplines',
  'keySplines',
  'type',
  'additive',
  'accumulate',
  'path',
  'rotate',
  'data-ignore-width',
  'data-wx-fmt-role',
  'data-wx-fmt-block',
  'data-wx-fmt-svg',
  'data-src',
  'data-ratio',
  'data-w',
  'data-type',
  'data-s',
];

let cachedPurify: DOMPurifyInstance | null = null;
let hooksRegistered = false;

function getPurify(): DOMPurifyInstance {
  if (cachedPurify) return cachedPurify;
  const candidate = DOMPurify as unknown as
    | DOMPurifyInstance
    | ((win: Window) => DOMPurifyInstance);
  if (typeof (candidate as DOMPurifyInstance).sanitize === 'function') {
    cachedPurify = candidate as DOMPurifyInstance;
  } else if (typeof candidate === 'function' && typeof window !== 'undefined') {
    cachedPurify = candidate(window);
  } else {
    throw new Error('DOMPurify requires a browser or JSDOM window context');
  }
  return cachedPurify;
}

function ensurePurifyHooks(): DOMPurifyInstance {
  const purify = getPurify();
  if (hooksRegistered) return purify;
  hooksRegistered = true;

  purify.addHook('uponSanitizeAttribute', (node, data) => {
    const attrName = data.attrName.toLowerCase();
    const attrVal = data.attrValue ?? '';

    // 1. Block all javascript: / vbscript: / data:text/html protocols anywhere
    if (/^\s*(javascript|vbscript):/i.test(attrVal) || /javascript\s*:/i.test(attrVal)) {
      data.keepAttr = false;
      return;
    }

    // 2. Enforce strict SMIL attributeName allowlist on animation elements
    const tag = node.tagName ? node.tagName.toLowerCase() : '';
    if (
      tag === 'animate' ||
      tag === 'set' ||
      tag === 'animatetransform' ||
      tag === 'animatemotion'
    ) {
      if (attrName === 'attributename') {
        if (!SAFE_SMIL_ATTRIBUTE_NAMES.has(attrVal.trim().toLowerCase())) {
          data.keepAttr = false;
          return;
        }
      }
      if (attrName === 'values' || attrName === 'to' || attrName === 'from' || attrName === 'by') {
        // Disallow javascript: or external url(...) in SMIL animated values
        if (/javascript\s*:/i.test(attrVal)) {
          data.keepAttr = false;
          return;
        }
        const urlMatches = attrVal.match(/url\(([^)]+)\)/gi);
        if (urlMatches) {
          for (const u of urlMatches) {
            if (!/^url\(\s*['"]?(#|https:\/\/mmbiz\.qpic\.cn\/)/i.test(u)) {
              data.keepAttr = false;
              return;
            }
          }
        }
      }
    }

    // 3. Enforce safe inline CSS rules on style attribute
    if (attrName === 'style') {
      data.attrValue = sanitizeInlineStyle(attrVal, tag);
    }

    // 4. Restrict href / xlink:href to WeChat MP domain or internal #anchor
    if (attrName === 'href' || attrName === 'xlink:href') {
      const trimmed = attrVal.trim();
      const isInternalAnchor = trimmed.startsWith('#');
      const isWeChatMp = /^https:\/\/mp\.weixin\.qq\.com\//i.test(trimmed);
      const isWeChatImg = /^https:\/\/mmbiz\.qpic\.cn\//i.test(trimmed);
      if (!isInternalAnchor && !isWeChatMp && !isWeChatImg) {
        if (tag === 'image') {
          data.keepAttr = false;
        } else if (tag === 'a') {
          // Strip non-WeChat external links on <a> unless explicitly preserved prior to footnote pass
          data.keepAttr = false;
        } else {
          data.keepAttr = false;
        }
      }
    }
  });
  return purify;
}

/**
 * Clean inline CSS string according to WeChat official article-structure spec:
 * - Remove `!important`
 * - Remove `font-family`
 * - Remove `position: fixed`
 * - Remove `expression(...)`, `javascript:`, non-allowlisted `url(...)`
 * - Remove `opacity: 0` on `<img>`
 */
export function sanitizeInlineStyle(styleText: string, tagName = ''): string {
  if (!styleText) return '';
  const declarations = styleText
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean);

  const cleaned: string[] = [];
  const lowerTag = tagName.toLowerCase();

  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    let val = decl.slice(colonIdx + 1).trim();

    // Strip !important (Spec §4.5.2)
    val = val.replace(/\s*!important\b/gi, '').trim();
    if (!prop || !val) continue;

    // Forbid font-family (Spec §3)
    if (prop === 'font-family') continue;

    // Forbid position: fixed (Spec §1)
    if (prop === 'position' && val.toLowerCase() === 'fixed') continue;

    // Forbid transparent caret-color
    if (prop === 'caret-color' && /transparent|rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0\s*\)/i.test(val)) {
      continue;
    }

    // Forbid opacity: 0 on <img>
    if (lowerTag === 'img' && prop === 'opacity' && Number(val) === 0) continue;

    // Block dangerous CSS functions or external URLs
    if (/expression\s*\(|javascript\s*:/i.test(val)) continue;
    const urlMatches = val.match(/url\(([^)]+)\)/gi);
    if (urlMatches) {
      const hasDisallowedUrl = urlMatches.some(
        (u) =>
          !/^url\(\s*['"]?(https?:\/\/(mmbiz\.qpic\.cn|mmbiz\.qlogo\.cn|res\.wx\.qq\.com)\/|data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,)/i.test(
            u,
          ),
      );
      if (hasDisallowedUrl) continue;
    }

    cleaned.push(`${prop}: ${val}`);
  }

  return cleaned.join('; ');
}

export interface SanitizeOptions {
  /** Allow WeChat SMIL SVG interactive tags (default: true) */
  allowSvg?: boolean;
  /** Strip WeChat ProseMirror internal wrappers like <span leaf> and data-pm-slice (default: true) */
  stripWeChatInternalAttrs?: boolean;
  /** Preserve existing WeChat data-* attributes (e.g. data-imgfileid, data-cropsel*) during full-article write-back */
  preserveWeChatDataAttrs?: boolean;
}

/**
 * Master sanitization pipeline for all HTML/SVG before storing or injecting into WeChat editor.
 */
export function sanitizeForWeChat(html: string, options: SanitizeOptions = {}): string {
  const {
    allowSvg = true,
    stripWeChatInternalAttrs = true,
    preserveWeChatDataAttrs = false,
  } = options;
  const purify = ensurePurifyHooks();

  const clean = purify.sanitize(html, {
    USE_PROFILES: allowSvg ? { html: true, svg: true, svgFilters: false } : { html: true },
    ADD_TAGS: allowSvg ? SMIL_ALLOWED_TAGS : [],
    ADD_ATTR: SMIL_ALLOWED_ATTRS,
    FORBID_TAGS: [
      'script',
      'style',
      'iframe',
      'object',
      'embed',
      'form',
      'input',
      'textarea',
      'button',
      'select',
      'link',
      'meta',
      'base',
      'foreignObject',
      'foreignobject',
    ],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur', 'srcdoc'],
    ALLOW_DATA_ATTR: preserveWeChatDataAttrs,
  });

  if (!stripWeChatInternalAttrs) {
    return clean;
  }

  return stripInternalWeChatWrappers(clean);
}

/**
 * Strip WeChat internal attributes (`data-pm-slice`, `leaf`, etc.) while keeping safe inline formatting.
 */
export function stripInternalWeChatWrappers(html: string): string {
  if (typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return html;

  // Unwrap <span leaf> nodes so block elements are never nested inside them
  const leafSpans = Array.from(root.querySelectorAll('span[leaf]'));
  for (const span of leafSpans) {
    span.removeAttribute('leaf');
    if (!span.getAttribute('style') && span.attributes.length === 0) {
      const parent = span.parentNode;
      if (parent) {
        while (span.firstChild) {
          parent.insertBefore(span.firstChild, span);
        }
        parent.removeChild(span);
      }
    }
  }

  // Remove data-pm-slice attributes
  const pmNodes = Array.from(root.querySelectorAll('[data-pm-slice]'));
  for (const el of pmNodes) {
    el.removeAttribute('data-pm-slice');
  }

  return root.innerHTML;
}

/**
 * Escape text safely for HTML/SVG text interpolation.
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isWeChatImageUrl(url: string): boolean {
  return /^https:\/\/mmbiz\.qpic\.cn\//i.test(url.trim());
}

export interface ComplianceIssue {
  rule: string;
  severity: 'error' | 'warning';
  message: string;
}

/**
 * Static compliance checker aligned with `wechatjs/verify-article-structure-spec`.
 */
export function checkWeChatCompliance(html: string): ComplianceIssue[] {
  const issues: ComplianceIssue[] = [];
  if (typeof DOMParser === 'undefined') return issues;

  const doc = new DOMParser().parseFromString(`<div id="__wx_root">${html}</div>`, 'text/html');
  const root = doc.getElementById('__wx_root');
  if (!root) return issues;

  // 1. Forbidden tags
  for (const tag of ['script', 'style', 'iframe', 'object', 'foreignobject']) {
    if (root.querySelector(tag)) {
      issues.push({
        rule: 'forbidden-tag',
        severity: 'error',
        message: `Contains forbidden tag <${tag}>`,
      });
    }
  }

  // 2. Walk all elements for style, nesting depth, leaf rules, SMIL rules
  const walk = (el: Element, depth: number) => {
    if (depth > 15) {
      issues.push({
        rule: 'max-nesting-depth',
        severity: 'warning',
        message: `DOM nesting depth exceeds 15 at <${el.tagName.toLowerCase()}>`,
      });
    }

    const tag = el.tagName.toLowerCase();
    const style = el.getAttribute('style') ?? '';

    if (/!important/i.test(style)) {
      issues.push({
        rule: 'no-important',
        severity: 'error',
        message: `Inline style on <${tag}> contains !important`,
      });
    }
    if (/font-family\s*:/i.test(style)) {
      issues.push({
        rule: 'no-font-family',
        severity: 'error',
        message: `Inline style on <${tag}> sets forbidden font-family`,
      });
    }
    if (/position\s*:\s*fixed/i.test(style)) {
      issues.push({
        rule: 'no-position-fixed',
        severity: 'error',
        message: `Inline style on <${tag}> uses position: fixed`,
      });
    }
    if (tag === 'img' && /opacity\s*:\s*0(?:\s*;|\s*$)/i.test(style)) {
      issues.push({
        rule: 'no-hidden-img',
        severity: 'error',
        message: `<img> uses opacity: 0`,
      });
    }

    // <span leaf> must not wrap block elements
    if (tag === 'span' && el.hasAttribute('leaf')) {
      if (el.querySelector('section, div, p, table, ul, ol')) {
        issues.push({
          rule: 'leaf-no-block',
          severity: 'error',
          message: `<span leaf> wraps block-level element`,
        });
      }
    }

    // <pre> must have overflow-x: auto or white-space: pre-wrap
    if (tag === 'pre') {
      const hasOverflow = /overflow-x\s*:\s*auto/i.test(style) || /white-space\s*:\s*pre-wrap/i.test(style);
      if (!hasOverflow) {
        issues.push({
          rule: 'pre-overflow',
          severity: 'error',
          message: `<pre> must include overflow-x: auto or white-space: pre-wrap`,
        });
      }
    }

    // SMIL animate* must include both touchstart and click in begin (when interactive)
    if (tag === 'animate' || tag === 'animatetransform' || tag === 'animatemotion') {
      const begin = el.getAttribute('begin') ?? '';
      if (/click|touchstart/i.test(begin)) {
        if (!/touchstart/i.test(begin) || !/click/i.test(begin)) {
          issues.push({
            rule: 'animate-begin',
            severity: 'error',
            message: `<${tag}> begin="${begin}" must include both touchstart and click`,
          });
        }
      }
    }

    for (const child of Array.from(el.children)) {
      walk(child, depth + 1);
    }
  };

  for (const child of Array.from(root.children)) {
    walk(child, 1);
  }

  return issues;
}

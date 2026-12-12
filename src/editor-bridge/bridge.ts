import {
  BRIDGE_CHANNEL,
  type BridgeAction,
  type BridgeEventMessage,
  type BridgeRequestMessage,
  type BridgeResponseMessage,
  type MpEditorReadyState,
} from './protocol';
import {
  isWeChatImageUrl,
  sanitizeForWeChat,
  stripInternalWeChatWrappers,
} from '../utils/sanitizer';

export type InjectionChannel = 'jsapi' | 'paste' | 'clipboard';

export interface InsertResult {
  ok: boolean;
  channel: InjectionChannel;
  message?: string;
}

export interface ArticleImageItem {
  url: string;
  alt: string;
  width?: string;
}

const BODY_EDITOR_SELECTORS = [
  '#edui1_iframeholder .ProseMirror[contenteditable="true"]',
  '.edui-body-container .ProseMirror[contenteditable="true"]',
  '#js_editor .ProseMirror[contenteditable="true"]',
  '.editor_area .ProseMirror[contenteditable="true"]',
  '#js_pm_editor .ProseMirror[contenteditable="true"]',
] as const;

const NON_BODY_HINT_RE = /(title|author|digest|abstract|summary|cover|标题|作者|摘要)/i;

/**
 * Determine whether a candidate ProseMirror element belongs to the article title/author/digest
 * rather than the main rich-text body.
 */
export function isNonBodyEditorField(el: HTMLElement): boolean {
  let curr: HTMLElement | null = el;
  let depth = 0;
  while (curr && depth < 5) {
    const id = curr.id ?? '';
    const cls = typeof curr.className === 'string' ? curr.className : '';
    const aria = curr.getAttribute('aria-label') ?? '';
    const placeholder =
      curr.getAttribute('data-placeholder') ?? curr.getAttribute('placeholder') ?? '';
    if (
      NON_BODY_HINT_RE.test(id) ||
      NON_BODY_HINT_RE.test(cls) ||
      NON_BODY_HINT_RE.test(aria) ||
      NON_BODY_HINT_RE.test(placeholder)
    ) {
      return true;
    }
    curr = curr.parentElement;
    depth++;
  }
  return false;
}

/**
 * Reliably locate the WeChat MP main body editor element,
 * strictly excluding title/author/digest ProseMirror inputs.
 */
export function findWeChatBodyEditor(rootDoc: Document = document): HTMLElement | null {
  for (const selector of BODY_EDITOR_SELECTORS) {
    const matches = Array.from(rootDoc.querySelectorAll<HTMLElement>(selector));
    const valid = matches.find((el) => !isNonBodyEditorField(el));
    if (valid) return valid;
  }

  const allProseMirrors = Array.from(
    rootDoc.querySelectorAll<HTMLElement>('.ProseMirror[contenteditable="true"]'),
  );
  const bodyCandidates = allProseMirrors.filter((el) => !isNonBodyEditorField(el));

  if (bodyCandidates.length === 1) {
    return bodyCandidates[0] ?? null;
  }
  if (bodyCandidates.length > 1) {
    // Pick the tallest/largest ProseMirror (article body is much taller than single-line fields)
    return bodyCandidates.reduce((best, curr) => {
      const bestRect = best.getBoundingClientRect();
      const currRect = curr.getBoundingClientRect();
      const bestScore = bestRect.height * Math.max(1, bestRect.width);
      const currScore = currRect.height * Math.max(1, currRect.width);
      if (currScore !== bestScore) return currScore > bestScore ? curr : best;
      // Tie-breaker in JSDOM (0x0 rects): body editor comes after title/author in DOM order
      return curr;
    });
  }

  // Legacy iframe fallback
  return rootDoc.querySelector<HTMLElement>('#ueditor_0');
}

const REQUEST_TIMEOUT_MS = 2500;

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Attach `data-pm-slice="0 0 []"` to the outermost block element so ProseMirror
 * does not flatten a block <section> into the current <p> during synthetic paste.
 */
export function attachPmSliceAttribute(html: string): string {
  if (typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return html;
  const firstEl = root.firstElementChild;
  if (firstEl) {
    firstEl.setAttribute('data-pm-slice', '0 0 []');
  }
  return root.innerHTML;
}

/**
 * Extract safe inline HTML from a raw selection fragment:
 * preserves <strong>, <b>, <em>, <i>, <u>, <br>, and inline <span> with color/text-decoration,
 * while stripping <span leaf>, data-pm-slice, and nested block wrappers.
 */
export function extractSafeInlineSelection(rawHtml: string): string {
  const cleaned = stripInternalWeChatWrappers(
    sanitizeForWeChat(rawHtml, { allowSvg: false, stripWeChatInternalAttrs: true }),
  );
  if (typeof DOMParser === 'undefined') return cleaned;
  const doc = new DOMParser().parseFromString(`<div>${cleaned}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return cleaned;

  const allowedInlineTags = new Set(['strong', 'b', 'em', 'i', 'u', 'span', 'br', 'code']);

  const serializeInline = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(serializeInline).join('');

    if (tag === 'br') return '<br />';
    if (allowedInlineTags.has(tag)) {
      if (tag === 'span') {
        const style = el.getAttribute('style') ?? '';
        // Only keep safe inline text formatting styles (color, font-weight, font-style, text-decoration)
        const keptDecls = style
          .split(';')
          .map((d) => d.trim())
          .filter((d) =>
            /^(color|font-weight|font-style|text-decoration|background-color)\s*:/i.test(d),
          );
        if (keptDecls.length > 0) {
          return `<span style="${keptDecls.join('; ')}">${inner}</span>`;
        }
        return inner;
      }
      return `<${tag}>${inner}</${tag}>`;
    }

    // Flatten block elements inside selection into inline text separated by <br />
    return inner;
  };

  const parts: string[] = [];
  for (const child of Array.from(root.childNodes)) {
    const piece = serializeInline(child);
    if (piece) parts.push(piece);
  }
  return parts.join('<br />').replace(/(<br \/>)+$/g, '').trim();
}

export class EditorBridge {
  private pending = new Map<string, PendingRequest>();
  private reqCounter = 0;
  private lastSavedRange: Range | null = null;
  private lastJsApiSelectionHtml = '';
  private jsApiAvailable = false;
  private listening = false;
  private observer: MutationObserver | null = null;
  private editorChangeCallbacks = new Set<(hasEditor: boolean) => void>();
  private contentChangeCallbacks = new Set<() => void>();
  private lastHasEditor = false;

  constructor() {
    this.initListeners();
  }

  private initListeners(): void {
    if (this.listening || typeof window === 'undefined') return;
    this.listening = true;

    window.addEventListener('message', this.handleWindowMessage);
    document.addEventListener('selectionchange', this.handleDocumentSelectionChange);
  }

  public destroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('message', this.handleWindowMessage);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('selectionchange', this.handleDocumentSelectionChange);
    }
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    for (const req of this.pending.values()) {
      clearTimeout(req.timer);
      req.reject(new Error('EditorBridge destroyed'));
    }
    this.pending.clear();
    this.listening = false;
  }

  private handleWindowMessage = (event: MessageEvent): void => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const data = event.data as BridgeResponseMessage | BridgeEventMessage | undefined;
    if (!data || data.channel !== BRIDGE_CHANNEL) return;

    if (data.direction === 'TO_ISOLATED') {
      const pending = this.pending.get(data.requestId);
      if (!pending) return;
      clearTimeout(pending.timer);
      this.pending.delete(data.requestId);
      if (data.ok) {
        pending.resolve(data.data);
      } else {
        pending.reject(new Error(data.error ?? 'Unknown bridge error'));
      }
      return;
    }

    if (data.direction === 'EVENT_TO_ISOLATED') {
      if (data.event === 'selectionchange') {
        const html = typeof data.payload?.html === 'string' ? data.payload.html : '';
        const text = typeof data.payload?.text === 'string' ? data.payload.text : '';
        this.lastJsApiSelectionHtml = html || text;
      } else if (data.event === 'contentchange') {
        for (const cb of this.contentChangeCallbacks) cb();
      }
    }
  };

  private handleDocumentSelectionChange = (): void => {
    const editor = this.detectEditorElement();
    if (!editor) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) {
      this.lastSavedRange = range.cloneRange();
    }
  };

  private callMainWorld<T = unknown>(
    action: BridgeAction,
    payload?: Record<string, unknown>,
  ): Promise<T> {
    if (typeof window === 'undefined') {
      return Promise.reject(new Error('No window context'));
    }
    const requestId = `req_${Date.now()}_${++this.reqCounter}`;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`Bridge timeout for action ${action}`));
      }, REQUEST_TIMEOUT_MS);

      this.pending.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
        timer,
      });

      const msg: BridgeRequestMessage = {
        channel: BRIDGE_CHANNEL,
        direction: 'TO_MAIN',
        requestId,
        action,
        payload,
      };
      window.postMessage(msg, window.location.origin);
    });
  }

  public detectEditorElement(): HTMLElement | null {
    if (typeof document === 'undefined') return null;
    return findWeChatBodyEditor(document);
  }

  public isEditPage(): boolean {
    if (this.detectEditorElement()) return true;
    if (typeof window !== 'undefined') {
      const href = window.location.href;
      return /mp\.weixin\.qq\.com\/cgi-bin\/appmsg/i.test(href) && /action=edit/i.test(href);
    }
    return false;
  }

  public async checkJsApiReady(): Promise<boolean> {
    try {
      const state = await this.callMainWorld<MpEditorReadyState>('GET_IS_READY');
      this.jsApiAvailable = Boolean(state?.isReady && state?.isNew);
      return this.jsApiAvailable;
    } catch {
      this.jsApiAvailable = false;
      return false;
    }
  }

  public getPreferredChannel(): InjectionChannel {
    if (this.jsApiAvailable) return 'jsapi';
    if (this.detectEditorElement()) return 'paste';
    return 'clipboard';
  }

  /**
   * Observe DOM mutations (throttled) to detect lazy mounting of ProseMirror editor.
   */
  public onEditorPresenceChange(cb: (hasEditor: boolean) => void): () => void {
    this.editorChangeCallbacks.add(cb);
    this.lastHasEditor = Boolean(this.detectEditorElement());
    cb(this.lastHasEditor);

    if (!this.observer && typeof MutationObserver !== 'undefined' && document.body) {
      let scheduled = false;
      const check = () => {
        scheduled = false;
        const hasEditor = Boolean(this.detectEditorElement());
        if (hasEditor !== this.lastHasEditor) {
          this.lastHasEditor = hasEditor;
          if (hasEditor) {
            void this.checkJsApiReady();
          }
          for (const listener of this.editorChangeCallbacks) {
            listener(hasEditor);
          }
        }
      };

      this.observer = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        setTimeout(check, 250);
      });

      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
      });
    }

    return () => {
      this.editorChangeCallbacks.delete(cb);
    };
  }

  public onContentChange(cb: () => void): () => void {
    this.contentChangeCallbacks.add(cb);
    return () => {
      this.contentChangeCallbacks.delete(cb);
    };
  }

  /**
   * 3-tier safe HTML insertion:
   * 1. Official __MP_Editor_JSAPI__ mp_editor_insert_html
   * 2. Synthetic ClipboardEvent('paste') with data-pm-slice="0 0 []" after selection sync
   * 3. System clipboard fallback (ClipboardItem)
   */
  public async insertHtml(rawHtml: string): Promise<InsertResult> {
    const cleanHtml = sanitizeForWeChat(rawHtml, {
      allowSvg: true,
      stripWeChatInternalAttrs: true,
    });

    // Tier 1: Official JSAPI
    if (this.jsApiAvailable || (await this.checkJsApiReady())) {
      try {
        await this.callMainWorld('INSERT_HTML', { html: cleanHtml, isSelect: false });
        return { ok: true, channel: 'jsapi' };
      } catch {
        this.jsApiAvailable = false;
      }
    }

    // Tier 2: Synthetic ClipboardEvent('paste') on ProseMirror
    const editorEl = this.detectEditorElement();
    if (editorEl && editorEl.tagName.toLowerCase() !== 'iframe') {
      const pasted = await this.dispatchSyntheticPaste(editorEl, cleanHtml);
      if (pasted) {
        return { ok: true, channel: 'paste' };
      }
    }

    // Tier 3: System clipboard fallback
    const copied = await this.copyHtmlToClipboard(cleanHtml);
    if (copied) {
      return {
        ok: true,
        channel: 'clipboard',
        message: '已复制到系统剪贴板，请点击正文后按 Ctrl+V 粘贴',
      };
    }

    return {
      ok: false,
      channel: 'clipboard',
      message: '当前页面未检测到可写入的编辑器，请确认处于图文编辑页。',
    };
  }

  /**
   * Restore saved selection, wait for selectionchange or next frame so ProseMirror syncs,
   * then dispatch synthetic ClipboardEvent('paste') with data-pm-slice="0 0 []".
   */
  private async dispatchSyntheticPaste(editorEl: HTMLElement, html: string): Promise<boolean> {
    try {
      editorEl.focus();
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        if (this.lastSavedRange && editorEl.contains(this.lastSavedRange.commonAncestorContainer)) {
          sel.addRange(this.lastSavedRange);
        } else {
          const endRange = document.createRange();
          endRange.selectNodeContents(editorEl);
          endRange.collapse(false);
          sel.addRange(endRange);
        }
      }

      // Wait for selectionchange or next animation frame so ProseMirror updates internal selection
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          document.removeEventListener('selectionchange', finish);
          resolve();
        };
        document.addEventListener('selectionchange', finish, { once: true });
        requestAnimationFrame(() => requestAnimationFrame(finish));
      });

      const pasteHtml = attachPmSliceAttribute(html);
      const dt = new DataTransfer();
      dt.setData('text/html', pasteHtml);
      dt.setData('text/plain', this.htmlToPlainText(pasteHtml));

      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
      });

      editorEl.dispatchEvent(pasteEvent);
      return true;
    } catch {
      return false;
    }
  }

  public async copyHtmlToClipboard(html: string): Promise<boolean> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        const htmlBlob = new Blob([html], { type: 'text/html' });
        const textBlob = new Blob([this.htmlToPlainText(html)], { type: 'text/plain' });
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': htmlBlob,
            'text/plain': textBlob,
          }),
        ]);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Read full editor HTML content via JSAPI first, falling back to DOM read-only snapshot.
   */
  public async getContent(): Promise<string> {
    if (this.jsApiAvailable || (await this.checkJsApiReady())) {
      try {
        const res = await this.callMainWorld<{ content?: string }>('GET_CONTENT');
        if (typeof res?.content === 'string') {
          return res.content;
        }
      } catch {
        this.jsApiAvailable = false;
      }
    }

    const editorEl = this.detectEditorElement();
    if (!editorEl) return '';
    if (editorEl.tagName.toLowerCase() === 'iframe') {
      const iframe = editorEl as HTMLIFrameElement;
      return iframe.contentDocument?.body?.innerHTML ?? '';
    }
    return editorEl.innerHTML;
  }

  /**
   * Write full article HTML back through the editor model transaction channel.
   * Never directly assigns editor.innerHTML on ProseMirror.
   */
  public async setContent(rawHtml: string): Promise<InsertResult> {
    const cleanHtml = sanitizeForWeChat(rawHtml, {
      allowSvg: true,
      stripWeChatInternalAttrs: false,
      preserveWeChatDataAttrs: true,
    });

    // Tier 1: Official JSAPI mp_editor_set_content
    if (this.jsApiAvailable || (await this.checkJsApiReady())) {
      try {
        await this.callMainWorld('SET_CONTENT', { content: cleanHtml });
        return { ok: true, channel: 'jsapi' };
      } catch {
        this.jsApiAvailable = false;
      }
    }

    // Tier 2: Select all inside ProseMirror and dispatch synthetic paste (supports Ctrl+Z & autosave)
    const editorEl = this.detectEditorElement();
    if (editorEl && editorEl.tagName.toLowerCase() !== 'iframe') {
      const range = document.createRange();
      range.selectNodeContents(editorEl);
      this.lastSavedRange = range;
      const pasted = await this.dispatchSyntheticPaste(editorEl, cleanHtml);
      if (pasted) {
        return { ok: true, channel: 'paste' };
      }
    }

    // Tier 3: Copy to clipboard
    const copied = await this.copyHtmlToClipboard(cleanHtml);
    if (copied) {
      return {
        ok: true,
        channel: 'clipboard',
        message: '全文排版结果已复制到剪贴板，请在正文全选（Ctrl+A）后粘贴（Ctrl+V）',
      };
    }

    return {
      ok: false,
      channel: 'clipboard',
      message: '未能写回编辑器内容，请确认处于图文编辑页。',
    };
  }

  /**
   * Read currently selected text/inline HTML inside the editor.
   */
  public getSelectedInlineHtml(): string {
    if (this.lastJsApiSelectionHtml.trim()) {
      return extractSafeInlineSelection(this.lastJsApiSelectionHtml);
    }

    const editorEl = this.detectEditorElement();
    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    let range: Range | null = null;

    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      const activeRange = sel.getRangeAt(0);
      if (editorEl && editorEl.contains(activeRange.commonAncestorContainer)) {
        range = activeRange;
      }
    } else if (this.lastSavedRange && !this.lastSavedRange.collapsed) {
      range = this.lastSavedRange;
    }

    if (!range) return '';
    const container = document.createElement('div');
    container.appendChild(range.cloneContents());
    return extractSafeInlineSelection(container.innerHTML);
  }

  /**
   * Wrap current selection (if any) into a style template, otherwise insert with default content.
   */
  public async insertOrWrapSelection(
    renderTemplate: (selectedContent?: string) => string,
    supportsWrapSelection: boolean,
  ): Promise<InsertResult> {
    const selected = supportsWrapSelection ? this.getSelectedInlineHtml() : '';
    const html = renderTemplate(selected || undefined);
    return this.insertHtml(html);
  }

  /**
   * Scan current article content for uploaded WeChat image URLs (`mmbiz.qpic.cn`).
   */
  public async getArticleImages(): Promise<ArticleImageItem[]> {
    const html = await this.getContent();
    if (!html || typeof DOMParser === 'undefined') return [];

    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const imgs = Array.from(doc.querySelectorAll('img'));
    const seen = new Set<string>();
    const results: ArticleImageItem[] = [];

    for (const img of imgs) {
      const candidate = img.getAttribute('data-src') || img.getAttribute('src') || '';
      if (!candidate || !isWeChatImageUrl(candidate)) continue;
      if (seen.has(candidate)) continue;
      seen.add(candidate);
      results.push({
        url: candidate,
        alt: img.getAttribute('alt') || `正文图片 ${results.length + 1}`,
        width: img.getAttribute('data-w') || undefined,
      });
    }

    return results;
  }

  private htmlToPlainText(html: string): string {
    if (typeof DOMParser === 'undefined') return html.replace(/<[^>]+>/g, '');
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    return doc.body.textContent ?? '';
  }
}

export const editorBridge = new EditorBridge();

import type { ExtensionMessage } from '../editor-bridge/protocol';

const MAX_PACK_BYTES = 512 * 1024; // 512KB
const FETCH_TIMEOUT_MS = 10_000; // 10s

async function fetchExternalPack(url: string): Promise<{ ok: boolean; text?: string; error?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, error: '无效的订阅源 URL' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: '仅支持 HTTPS 外部订阅源' };
  }

  const originPattern = `${parsed.origin}/*`;
  const hasPermission = await chrome.permissions.contains({ origins: [originPattern] });
  if (!hasPermission) {
    return {
      ok: false,
      error: `尚未授予 ${parsed.origin} 的访问权限，请在扩展设置页点击授权后再试。`,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(parsed.toString(), {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { ok: false, error: `HTTP 请求失败（状态码 ${response.status}）` };
    }
    const contentLength = Number(response.headers.get('content-length') ?? 0);
    if (contentLength > MAX_PACK_BYTES) {
      return { ok: false, error: '模板包体积超过 512KB 上限' };
    }
    const text = await response.text();
    const byteLength = new TextEncoder().encode(text).length;
    if (byteLength > MAX_PACK_BYTES) {
      return { ok: false, error: '模板包体积超过 512KB 上限' };
    }
    return { ok: true, text };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, error: '拉取订阅源超时（超过 10 秒）' };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : '拉取订阅源失败',
    };
  } finally {
    clearTimeout(timer);
  }
}

export default defineBackground(() => {
  // Handle browser toolbar icon click: toggle side drawer on mp.weixin.qq.com
  chrome.action.onClicked.addListener(async (tab) => {
    if (!tab.id) return;
    const url = tab.url ?? '';
    if (!url.startsWith('https://mp.weixin.qq.com/')) {
      return;
    }

    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: 'TOGGLE_DRAWER',
      } satisfies ExtensionMessage);
    } catch {
      // Content script might not be ready on very early page load
    }
  });

  // Handle messages from content script or options page
  chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return false;

    if (message.type === 'OPEN_OPTIONS_PAGE') {
      const optionsUrl = chrome.runtime.getURL(
        `options.html${message.hash ? `#${message.hash}` : ''}`,
      );
      chrome.tabs.create({ url: optionsUrl });
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'FETCH_PACK_URL') {
      fetchExternalPack(message.url).then(sendResponse);
      return true; // keep channel open for async response
    }

    return false;
  });
});

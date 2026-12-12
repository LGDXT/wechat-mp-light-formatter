import {
  BRIDGE_CHANNEL,
  type BridgeRequestMessage,
  type BridgeResponseMessage,
  type BridgeEventMessage,
} from '../editor-bridge/protocol';

interface MpEditorInvokeOptions {
  apiName: string;
  apiParam?: Record<string, unknown>;
  sucCb?: (res: unknown) => void;
  errCb?: (err: unknown) => void;
}

interface MpEditorJsApi {
  invoke?: (options: MpEditorInvokeOptions) => unknown;
  on?: (eventName: string, handler: (payload?: unknown) => void) => void;
  mp_editor_get_isready?: () => unknown;
  mp_editor_insert_html?: (params: { html: string; isSelect?: boolean }) => unknown;
  mp_editor_get_content?: () => unknown;
  mp_editor_set_content?: (params: { content: string }) => unknown;
  mp_editor_set_selection?: (params: Record<string, unknown>) => unknown;
}

declare global {
  interface Window {
    __MP_Editor_JSAPI__?: MpEditorJsApi;
    __WX_MP_FMT_MAIN_BRIDGE_INSTALLED__?: boolean;
  }
}

/**
 * Invoke WeChat MP Editor JSAPI using the official `{ apiName, apiParam, sucCb, errCb }` signature.
 * Falls back to direct method call if a mock/alternate shape exposes the method directly.
 */
function callMpApi(
  api: MpEditorJsApi,
  methodName: string,
  params?: Record<string, unknown>,
): Promise<unknown> {
  if (typeof api.invoke === 'function') {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`JSAPI ${methodName} callback timeout`));
        }
      }, 2200);

      try {
        const ret = api.invoke!({
          apiName: methodName,
          apiParam: params ?? {},
          sucCb: (res: unknown) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(res);
            }
          },
          errCb: (err: unknown) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(
                err instanceof Error
                  ? err
                  : new Error(typeof err === 'string' ? err : JSON.stringify(err)),
              );
            }
          },
        });

        // Also handle Promise return if future WeChat versions return a Promise
        if (ret && typeof (ret as Promise<unknown>).then === 'function') {
          (ret as Promise<unknown>).then(
            (val) => {
              if (!settled && val !== undefined) {
                settled = true;
                clearTimeout(timer);
                resolve(val);
              }
            },
            (err) => {
              if (!settled) {
                settled = true;
                clearTimeout(timer);
                reject(err);
              }
            },
          );
        }
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      }
    });
  }

  const direct = (api as Record<string, unknown>)[methodName];
  if (typeof direct === 'function') {
    return Promise.resolve((direct as (p?: Record<string, unknown>) => unknown)(params));
  }

  return Promise.reject(new Error(`JSAPI method ${methodName} is not available`));
}

function normalizeReadyResult(raw: unknown): { isReady: boolean; isNew: boolean } {
  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as Record<string, unknown>;
    return {
      isReady: Boolean(obj.isReady ?? obj.is_ready ?? obj.ready),
      isNew: Boolean(obj.isNew ?? obj.is_new ?? true),
    };
  }
  return { isReady: Boolean(raw), isNew: Boolean(raw) };
}

function postResponse(msg: Omit<BridgeResponseMessage, 'channel' | 'direction'>): void {
  window.postMessage(
    {
      channel: BRIDGE_CHANNEL,
      direction: 'TO_ISOLATED',
      ...msg,
    } satisfies BridgeResponseMessage,
    window.location.origin,
  );
}

function postEvent(
  event: 'selectionchange' | 'contentchange',
  payload?: Record<string, unknown>,
): void {
  window.postMessage(
    {
      channel: BRIDGE_CHANNEL,
      direction: 'EVENT_TO_ISOLATED',
      event,
      payload,
    } satisfies BridgeEventMessage,
    window.location.origin,
  );
}

export default defineContentScript({
  matches: ['https://mp.weixin.qq.com/*'],
  world: 'MAIN',
  runAt: 'document_idle',
  main() {
    if (window.__WX_MP_FMT_MAIN_BRIDGE_INSTALLED__) return;
    window.__WX_MP_FMT_MAIN_BRIDGE_INSTALLED__ = true;

    let eventsBound = false;

    const tryBindEvents = () => {
      if (eventsBound) return;
      const api = window.__MP_Editor_JSAPI__;
      if (api && typeof api.on === 'function') {
        eventsBound = true;
        try {
          api.on('selectionchange', (payload) => {
            postEvent(
              'selectionchange',
              typeof payload === 'object' && payload !== null
                ? (payload as Record<string, unknown>)
                : { value: payload },
            );
          });
          api.on('contentchange', (payload) => {
            postEvent(
              'contentchange',
              typeof payload === 'object' && payload !== null
                ? (payload as Record<string, unknown>)
                : { value: payload },
            );
          });
        } catch {
          // Ignore binding failure if official event API shape differs
        }
      }
    };

    window.addEventListener('message', async (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data as BridgeRequestMessage | undefined;
      if (!data || data.channel !== BRIDGE_CHANNEL || data.direction !== 'TO_MAIN') return;

      const api = window.__MP_Editor_JSAPI__;
      if (!api) {
        if (data.action === 'GET_IS_READY') {
          postResponse({
            requestId: data.requestId,
            ok: true,
            data: { isReady: false, isNew: false },
          });
        } else {
          postResponse({
            requestId: data.requestId,
            ok: false,
            error: '__MP_Editor_JSAPI__ is unavailable',
          });
        }
        return;
      }

      tryBindEvents();

      try {
        switch (data.action) {
          case 'GET_IS_READY': {
            const raw = await callMpApi(api, 'mp_editor_get_isready', {});
            postResponse({
              requestId: data.requestId,
              ok: true,
              data: normalizeReadyResult(raw),
            });
            break;
          }
          case 'INSERT_HTML': {
            const html = String(data.payload?.html ?? '');
            const isSelect = Boolean(data.payload?.isSelect ?? false);
            const res = await callMpApi(api, 'mp_editor_insert_html', { html, isSelect });
            postResponse({ requestId: data.requestId, ok: true, data: res });
            break;
          }
          case 'GET_CONTENT': {
            const res = await callMpApi(api, 'mp_editor_get_content', {});
            const content =
              typeof res === 'string'
                ? res
                : typeof res === 'object' && res !== null && 'content' in res
                  ? String((res as { content: unknown }).content ?? '')
                  : '';
            postResponse({ requestId: data.requestId, ok: true, data: { content } });
            break;
          }
          case 'SET_CONTENT': {
            const content = String(data.payload?.content ?? '');
            const res = await callMpApi(api, 'mp_editor_set_content', { content });
            postResponse({ requestId: data.requestId, ok: true, data: res });
            break;
          }
          case 'SET_SELECTION': {
            const res = await callMpApi(api, 'mp_editor_set_selection', data.payload ?? {});
            postResponse({ requestId: data.requestId, ok: true, data: res });
            break;
          }
          default: {
            postResponse({
              requestId: data.requestId,
              ok: false,
              error: `Unsupported bridge action: ${data.action}`,
            });
          }
        }
      } catch (err) {
        postResponse({
          requestId: data.requestId,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    });
  },
});

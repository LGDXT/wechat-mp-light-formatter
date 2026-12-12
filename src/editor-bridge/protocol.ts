export const BRIDGE_CHANNEL = 'WX_MP_LIGHT_FORMATTER_BRIDGE_V1';

export type BridgeAction =
  | 'GET_IS_READY'
  | 'INSERT_HTML'
  | 'GET_CONTENT'
  | 'SET_CONTENT'
  | 'SET_SELECTION'
  | 'GET_SELECTION_HTML';

export interface BridgeRequestMessage {
  channel: typeof BRIDGE_CHANNEL;
  direction: 'TO_MAIN';
  requestId: string;
  action: BridgeAction;
  payload?: Record<string, unknown>;
}

export interface BridgeResponseMessage {
  channel: typeof BRIDGE_CHANNEL;
  direction: 'TO_ISOLATED';
  requestId: string;
  ok: boolean;
  data?: unknown;
  error?: string;
}

export interface BridgeEventMessage {
  channel: typeof BRIDGE_CHANNEL;
  direction: 'EVENT_TO_ISOLATED';
  event: 'selectionchange' | 'contentchange';
  payload?: Record<string, unknown>;
}

export type BridgeMessage =
  | BridgeRequestMessage
  | BridgeResponseMessage
  | BridgeEventMessage;

export interface MpEditorReadyState {
  isReady: boolean;
  isNew: boolean;
}

export type ExtensionMessage =
  | { type: 'TOGGLE_DRAWER' }
  | { type: 'SHOW_NON_EDITOR_NOTICE'; message: string }
  | { type: 'OPEN_OPTIONS_PAGE'; hash?: string }
  | { type: 'FETCH_PACK_URL'; url: string };

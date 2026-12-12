import React from 'react';
import ReactDOM from 'react-dom/client';
import type { ExtensionMessage } from '../editor-bridge/protocol';
import { editorBridge } from '../editor-bridge/bridge';
import { DrawerRoot } from '../ui/DrawerRoot';
import '../ui/styles.css';

export default defineContentScript({
  matches: ['https://mp.weixin.qq.com/*'],
  cssInjectionMode: 'ui',
  runAt: 'document_idle',
  async main(ctx) {
    let toggleHandler: (() => void) | null = null;
    let toastHandler: ((msg: string) => void) | null = null;

    const ui = await createShadowRootUi(ctx, {
      name: 'wx-mp-light-formatter-root',
      position: 'overlay',
      zIndex: 2147483000,
      onMount: (container) => {
        const appMount = document.createElement('div');
        appMount.id = 'wx-mp-fmt-app';
        container.appendChild(appMount);

        const root = ReactDOM.createRoot(appMount);
        root.render(
          React.createElement(DrawerRoot, {
            onRegisterControllers: (controllers: {
              toggleDrawer: () => void;
              showNotice: (msg: string) => void;
            }) => {
              toggleHandler = controllers.toggleDrawer;
              toastHandler = controllers.showNotice;
            },
          }),
        );
        return root;
      },
      onRemove: (root) => {
        root?.unmount();
        editorBridge.destroy();
      },
    });

    ui.mount();

    // Listen to toolbar icon click messages from background Service Worker
    chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
      if (!message || typeof message !== 'object') return;
      if (message.type === 'TOGGLE_DRAWER') {
        if (!editorBridge.isEditPage()) {
          toastHandler?.('请在微信公众号「图文编辑页」使用排版助手');
          return;
        }
        toggleHandler?.();
      } else if (message.type === 'SHOW_NON_EDITOR_NOTICE') {
        toastHandler?.(message.message);
      }
    });
  },
});

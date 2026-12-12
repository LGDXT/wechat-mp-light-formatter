import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutGrid,
  Settings,
  Sparkles,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import { editorBridge } from '../editor-bridge/bridge';
import {
  clearArticleFormatting,
  formatArticleHtml,
  replaceArticleThemeColor,
} from '../formatters/globalFormatter';
import { beautifyArticleImages } from '../formatters/imageBeautifier';
import {
  addCustomTemplate,
  deleteCustomTemplate,
  deleteFormatPreset,
  exportConfigJson,
  importConfigJson,
  loadStorageData,
  removeInstalledPack,
  resetStorageData,
  saveFormatPreset,
  toggleFavoriteTemplate,
  toggleInstalledPack,
  updateUserSettings,
  upsertInstalledPack,
} from '../storage';
import { parseAndValidateTemplatePack } from '../templates/packLoader';
import {
  createDefaultStorageData,
  type FormatPreset,
  type FormatRuleConfig,
  type StorageData,
  type UserSettings,
} from '../storage/schema';
import type { StyleTemplate } from '../templates/styles/types';
import { FloatingToggle } from './components/FloatingToggle';
import { MobilePreviewModal } from './components/MobilePreviewModal';
import { ThemeColorBar } from './components/ThemeColorBar';
import { FormatTab } from './tabs/FormatTab';
import { SettingsTab } from './tabs/SettingsTab';
import { StylesTab } from './tabs/StylesTab';
import { SvgTab } from './tabs/SvgTab';
import { ToolsTab } from './tabs/ToolsTab';

interface DrawerRootProps {
  onRegisterControllers?: (controllers: {
    toggleDrawer: () => void;
    showNotice: (msg: string) => void;
  }) => void;
}

const TABS: {
  id: UserSettings['activeTab'];
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'styles', label: '样式库', icon: LayoutGrid },
  { id: 'svg', label: 'SVG交互', icon: Sparkles },
  { id: 'format', label: '一键排版', icon: Wand2 },
  { id: 'tools', label: '效率工具', icon: Wrench },
  { id: 'settings', label: '设置', icon: Settings },
];

export const DrawerRoot: React.FC<DrawerRootProps> = ({ onRegisterControllers }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasEditor, setHasEditor] = useState(() => editorBridge.isEditPage());
  const [storage, setStorage] = useState<StorageData>(() => createDefaultStorageData());
  const [notice, setNotice] = useState<string | null>(null);
  const [drawerWidth, setDrawerWidth] = useState<number>(360);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resizingRef = useRef(false);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 3200);
  }, []);

  useEffect(() => {
    loadStorageData().then((data) => {
      setStorage(data);
      setDrawerWidth(data.userSettings.drawerWidth);
    });

    const unsub = editorBridge.onEditorPresenceChange((present) => {
      setHasEditor(present || editorBridge.isEditPage());
    });
    return unsub;
  }, []);

  useEffect(() => {
    onRegisterControllers?.({
      toggleDrawer: () => setIsOpen((prev) => !prev),
      showNotice,
    });
  }, [onRegisterControllers, showNotice]);

  const handleUpdateSettings = useCallback(async (patch: Partial<UserSettings>) => {
    const next = await updateUserSettings(patch);
    setStorage(next);
    if (patch.drawerWidth !== undefined) {
      setDrawerWidth(patch.drawerWidth);
    }
  }, []);

  const handleInsertStyleTemplate = useCallback(
    async (tpl: StyleTemplate) => {
      const res = await editorBridge.insertOrWrapSelection(
        (selected) =>
          tpl.render({
            content: selected,
            primaryColor: storage.userSettings.primaryColor,
            borderRadius: storage.userSettings.borderRadius,
            surfaceTone: storage.userSettings.surfaceTone,
          }),
        tpl.supportsWrapSelection,
      );
      if (res.ok) {
        await handleUpdateSettings({ lastAppliedThemeColor: storage.userSettings.primaryColor });
        showNotice(
          res.message ??
            (res.channel === 'jsapi'
              ? `已插入「${tpl.name}」`
              : `已通过兼容通道插入「${tpl.name}」`),
        );
      } else {
        showNotice(res.message ?? '插入失败');
      }
    },
    [storage.userSettings, handleUpdateSettings, showNotice],
  );

  const handleRunFormat = useCallback(
    async (rules: FormatRuleConfig) => {
      const currentHtml = await editorBridge.getContent();
      if (!currentHtml.trim()) {
        showNotice('当前正文为空，无需格式化');
        return;
      }
      const formatted = formatArticleHtml(currentHtml, rules);
      const res = await editorBridge.setContent(formatted);
      showNotice(res.message ?? (res.ok ? '全文一键排版完成（支持 Ctrl+Z 撤销）' : '排版写回失败'));
    },
    [showNotice],
  );

  const handleClearFormat = useCallback(async () => {
    const currentHtml = await editorBridge.getContent();
    if (!currentHtml.trim()) {
      showNotice('当前正文为空');
      return;
    }
    const cleared = clearArticleFormatting(currentHtml);
    const res = await editorBridge.setContent(cleared);
    showNotice(res.message ?? (res.ok ? '已清除杂乱格式与自定义字体' : '清格式失败'));
  }, [showNotice]);

  const handleSyncArticleThemeColor = useCallback(
    async (targetHex?: string) => {
      const nextColor = targetHex ?? storage.userSettings.primaryColor;
      const oldColor = storage.userSettings.lastAppliedThemeColor;
      const currentHtml = await editorBridge.getContent();
      if (!currentHtml.trim()) {
        showNotice('当前正文为空');
        return;
      }
      const updated = replaceArticleThemeColor(currentHtml, oldColor, nextColor);
      const res = await editorBridge.setContent(updated);
      if (res.ok) {
        await handleUpdateSettings({
          primaryColor: nextColor,
          lastAppliedThemeColor: nextColor,
        });
      }
      showNotice(res.message ?? (res.ok ? `已将正文主题色同步替换为 ${nextColor}` : '换色写回失败'));
    },
    [storage.userSettings, handleUpdateSettings, showNotice],
  );

  const handleResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    resizingRef.current = true;
    const startX = e.clientX;
    const startWidth = drawerWidth;

    const onMove = (moveEvent: PointerEvent) => {
      if (!resizingRef.current) return;
      const delta = startX - moveEvent.clientX;
      const clamped = Math.max(320, Math.min(440, Math.round(startWidth + delta)));
      setDrawerWidth(clamped);
    };

    const onUp = () => {
      resizingRef.current = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDrawerWidth((latest) => {
        void handleUpdateSettings({ drawerWidth: latest });
        return latest;
      });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <>
      {/* Non-intrusive Toast Notification (works even on non-editor mp.weixin.qq.com pages) */}
      {notice && (
        <div className="fixed right-4 top-4 z-[2147483010] max-w-xs rounded-lg bg-slate-900/95 px-3.5 py-2 text-xs font-medium text-white shadow-xl">
          {notice}
        </div>
      )}

      {/* Closed state: zero visual intrusion on non-editor pages; optional minimal floating toggle on edit page */}
      {!isOpen && hasEditor && !storage.userSettings.hideFloatingButton && (
        <FloatingToggle
          topY={storage.userSettings.floatingButtonY}
          primaryColor={storage.userSettings.primaryColor}
          onOpen={() => setIsOpen(true)}
          onChangeY={(y) => void handleUpdateSettings({ floatingButtonY: y })}
        />
      )}

      {/* Open state: pure right-docked drawer */}
      {isOpen && (
        <aside
          style={{ width: `${drawerWidth}px` }}
          className="fixed bottom-0 right-0 top-0 z-[2147483002] flex flex-col border-l border-slate-200 bg-slate-50 shadow-2xl"
        >
          {/* Left resize handle */}
          <div
            onPointerDown={handleResizeStart}
            title="拖拽调节抽屉宽度（320px–440px）"
            className="absolute bottom-0 left-0 top-0 w-1.5 cursor-ew-resize hover:bg-emerald-400/50"
          />

          {/* Header */}
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span
                style={{ backgroundColor: storage.userSettings.primaryColor }}
                className="inline-block h-2.5 w-2.5 rounded-full"
              />
              <span className="text-sm font-bold text-slate-800">公众号轻量排版助手</span>
            </div>
            <button
              type="button"
              title="收起侧边抽屉"
              onClick={() => setIsOpen(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {/* Theme Color Quick Bar */}
          <ThemeColorBar
            primaryColor={storage.userSettings.primaryColor}
            onChangeColor={(hex) => void handleUpdateSettings({ primaryColor: hex })}
            onSyncArticleColor={(hex) => void handleSyncArticleThemeColor(hex)}
          />

          {/* 5 Core Tabs */}
          <nav className="grid grid-cols-5 border-b border-slate-200 bg-white">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = storage.userSettings.activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => void handleUpdateSettings({ activeTab: tab.id })}
                  className={`flex flex-col items-center justify-center gap-0.5 border-b-2 py-2 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Content */}
          <main className="min-h-0 flex-1 overflow-hidden">
            {storage.userSettings.activeTab === 'styles' && (
              <StylesTab
                storage={storage}
                onUpdateSettings={(patch) => void handleUpdateSettings(patch)}
                onToggleFavorite={async (id) => setStorage(await toggleFavoriteTemplate(id))}
                onDeleteCustom={async (id) => {
                  setStorage(await deleteCustomTemplate(id));
                  showNotice('已删除本地收藏样式');
                }}
                onInsertTemplate={(tpl) => void handleInsertStyleTemplate(tpl)}
              />
            )}

            {storage.userSettings.activeTab === 'svg' && (
              <SvgTab
                storage={storage}
                onScanArticleImages={() => editorBridge.getArticleImages()}
                onInsertSvgHtml={async (html, name) => {
                  const res = await editorBridge.insertHtml(html);
                  showNotice(res.message ?? (res.ok ? `已插入 SVG 组件「${name}」` : '插入失败'));
                }}
              />
            )}

            {storage.userSettings.activeTab === 'format' && (
              <FormatTab
                storage={storage}
                onRunFormat={(rules) => void handleRunFormat(rules)}
                onClearFormat={() => void handleClearFormat()}
                onSyncThemeColor={() => void handleSyncArticleThemeColor()}
                onSavePreset={async (preset: FormatPreset) => {
                  setStorage(await saveFormatPreset(preset));
                  showNotice(`已保存预设「${preset.name}」`);
                }}
                onDeletePreset={async (id) => {
                  setStorage(await deleteFormatPreset(id));
                  showNotice('已删除排版预设');
                }}
              />
            )}

            {storage.userSettings.activeTab === 'tools' && (
              <ToolsTab
                primaryColor={storage.userSettings.primaryColor}
                onOpenMobilePreview={async () => {
                  const content = await editorBridge.getContent();
                  setPreviewHtml(content);
                  setPreviewOpen(true);
                }}
                onInsertMarkdownHtml={async (html) => {
                  const res = await editorBridge.insertHtml(html);
                  showNotice(res.message ?? (res.ok ? 'Markdown 排版已插入正文' : '插入失败'));
                }}
                onBeautifyImages={async (opts) => {
                  const currentHtml = await editorBridge.getContent();
                  if (!currentHtml.trim()) {
                    showNotice('当前正文为空');
                    return;
                  }
                  const { html, count } = beautifyArticleImages(currentHtml, opts);
                  if (count === 0) {
                    showNotice('当前正文中未检测到可美化的图片');
                    return;
                  }
                  const res = await editorBridge.setContent(html);
                  showNotice(
                    res.message ?? (res.ok ? `已美化正文中的 ${count} 张图片` : '图片美化写回失败'),
                  );
                }}
                onSaveClippedStyle={async (name, sanitizedHtml) => {
                  const next = await addCustomTemplate({
                    id: `custom-${Date.now()}`,
                    name,
                    category: 'custom',
                    tags: ['剪藏', '自定义'],
                    html: sanitizedHtml,
                    createdAt: Date.now(),
                  });
                  setStorage(next);
                  showNotice(`已将「${name}」保存到我的收藏`);
                }}
              />
            )}

            {storage.userSettings.activeTab === 'settings' && (
              <SettingsTab
                storage={storage}
                onUpdateSettings={(patch) => void handleUpdateSettings(patch)}
                onExportJson={exportConfigJson}
                onImportJson={async (text, mode) => {
                  setStorage(await importConfigJson(text, mode));
                }}
                onResetAll={async () => {
                  setStorage(await resetStorageData());
                }}
                onNotify={showNotice}
                packSection={
                  <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        社区 JSON 模板包（{storage.installedPacks.length}）
                      </span>
                      <label className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
                        导入本地 .json
                        <input
                          type="file"
                          accept="application/json,.json"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const manifest = parseAndValidateTemplatePack(await file.text());
                              const now = Date.now();
                              const next = await upsertInstalledPack({
                                packId: manifest.packId,
                                enabled: true,
                                installedAt: now,
                                updatedAt: now,
                                manifest,
                              });
                              setStorage(next);
                              showNotice(`已安装社区模板包「${manifest.name}」`);
                            } catch (err) {
                              showNotice(err instanceof Error ? err.message : '模板包导入失败');
                            }
                          }}
                        />
                      </label>
                    </div>
                    {storage.installedPacks.length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        暂未安装社区模板包，可导入本地 JSON 或在下方独立设置页添加 HTTPS 订阅源。
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {storage.installedPacks.map((pack) => (
                          <div
                            key={pack.packId}
                            className="flex items-center justify-between rounded border border-slate-100 bg-slate-50 px-2 py-1.5 text-[11px]"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-slate-700">
                                {pack.manifest.name} v{pack.manifest.version}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {pack.manifest.styles.length} 样式 / {pack.manifest.svgTemplates.length} SVG
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <input
                                type="checkbox"
                                checked={pack.enabled}
                                onChange={async (ev) =>
                                  setStorage(await toggleInstalledPack(pack.packId, ev.target.checked))
                                }
                                className="h-3.5 w-3.5 accent-emerald-600"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  setStorage(await removeInstalledPack(pack.packId));
                                  showNotice(`已卸载「${pack.manifest.name}」`);
                                }}
                                className="text-rose-500 hover:underline"
                              >
                                卸载
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                }
              />
            )}
          </main>
        </aside>
      )}

      <MobilePreviewModal
        open={previewOpen}
        html={previewHtml}
        onRefresh={async () => {
          setPreviewHtml(await editorBridge.getContent());
          showNotice('已刷新手机端预览内容');
        }}
        onClose={() => setPreviewOpen(false)}
      />
    </>
  );
};

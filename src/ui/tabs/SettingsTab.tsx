import React, { useRef, useState } from 'react';
import { Download, ExternalLink, RotateCcw, Upload } from 'lucide-react';
import type { StorageData, UserSettings } from '../../storage/schema';
import type { ExtensionMessage } from '../../editor-bridge/protocol';

interface SettingsTabProps {
  storage: StorageData;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onExportJson: () => Promise<string>;
  onImportJson: (jsonText: string, mode: 'merge' | 'overwrite') => Promise<void>;
  onResetAll: () => Promise<void>;
  onNotify: (msg: string) => void;
  packSection?: React.ReactNode;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  storage,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onResetAll,
  onNotify,
  packSection,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'overwrite'>('merge');

  const handleExport = async () => {
    const json = await onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wx-mp-formatter-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('已导出本地配置 JSON 文件');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await onImportJson(text, importMode);
      onNotify(importMode === 'merge' ? '配置已合并导入' : '配置已覆盖导入');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '导入失败');
    }
  };

  const handleOpenOptions = () => {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime?.id && chrome.runtime?.sendMessage) {
        void chrome.runtime.sendMessage({
          type: 'OPEN_OPTIONS_PAGE',
          hash: 'packs',
        } satisfies ExtensionMessage);
      } else {
        onNotify('扩展刚完成更新，请先刷新当前公众号页面');
      }
    } catch {
      onNotify('扩展刚完成更新，请先刷新当前公众号页面');
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto p-3 space-y-3">
      {/* Preferences */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
        <div className="text-xs font-semibold text-slate-800">界面与偏好设置</div>

        <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
          <span>隐藏页面右侧悬浮「排版」按钮</span>
          <input
            type="checkbox"
            checked={storage.userSettings.hideFloatingButton}
            onChange={(e) => onUpdateSettings({ hideFloatingButton: e.target.checked })}
            className="h-3.5 w-3.5 accent-emerald-600"
          />
        </label>
        <p className="text-[11px] text-slate-400">
          隐藏后仍可随时点击浏览器右上角插件图标呼出或关闭侧边抽屉。
        </p>

        <div className="space-y-1 pt-1">
          <div className="flex justify-between text-[11px] text-slate-600">
            <span>侧边抽屉宽度</span>
            <span className="font-mono">{storage.userSettings.drawerWidth}px</span>
          </div>
          <input
            type="range"
            min={320}
            max={440}
            step={10}
            value={storage.userSettings.drawerWidth}
            onChange={(e) => onUpdateSettings({ drawerWidth: Number(e.target.value) })}
            className="w-full accent-emerald-600"
          />
        </div>
      </div>

      {/* Community Template Packs Section (rendered in Phase 3) */}
      {packSection}

      {/* Independent Options Page Link */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
        <div className="text-xs font-semibold text-slate-800">扩展设置与外部订阅授权</div>
        <p className="text-[11px] text-slate-500">
          添加外部 HTTPS 社区模板包订阅源时，需要在独立扩展页按目标域名最小化授予访问权限。
        </p>
        <button
          type="button"
          onClick={handleOpenOptions}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>打开独立扩展设置页</span>
        </button>
      </div>

      {/* Local Data Backup & Restore */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
        <div className="text-xs font-semibold text-slate-800">本地数据导入与导出</div>
        <p className="text-[11px] text-slate-500">
          所有偏好、预设方案、收藏与本地剪藏均保存在本机浏览器（零后端、零登录）。
        </p>

        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          <span>导入模式：</span>
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <input
              type="radio"
              name="importMode"
              checked={importMode === 'merge'}
              onChange={() => setImportMode('merge')}
              className="accent-emerald-600"
            />
            合并
          </label>
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <input
              type="radio"
              name="importMode"
              checked={importMode === 'overwrite'}
              onChange={() => setImportMode('overwrite')}
              className="accent-emerald-600"
            />
            覆盖
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            导出 JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            导入 JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <button
          type="button"
          onClick={async () => {
            await onResetAll();
            onNotify('已重置为默认配置');
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50/60 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-100/70"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置全部默认数据
        </button>
      </div>

      {/* About */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500 space-y-1">
        <div className="font-semibold text-slate-700">公众号轻量排版助手 v1.0.0</div>
        <div>开源免费 · 零广告 · 纯本地存储 · MIT License</div>
      </div>
    </div>
  );
};

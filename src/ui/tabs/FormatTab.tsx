import React, { useState } from 'react';
import { Eraser, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { FormatPreset, FormatRuleConfig, StorageData } from '../../storage/schema';

interface FormatTabProps {
  storage: StorageData;
  onRunFormat: (rules: FormatRuleConfig) => void;
  onClearFormat: () => void;
  onSyncThemeColor: () => void;
  onSavePreset: (preset: FormatPreset) => void;
  onDeletePreset: (presetId: string) => void;
}

export const FormatTab: React.FC<FormatTabProps> = ({
  storage,
  onRunFormat,
  onClearFormat,
  onSyncThemeColor,
  onSavePreset,
  onDeletePreset,
}) => {
  const defaultPreset = storage.formatPresets[0];
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset?.id ?? '');
  const [rules, setRules] = useState<FormatRuleConfig>(
    defaultPreset?.rules ?? {
      fontSize: 15,
      lineHeight: 1.75,
      letterSpacing: 0.5,
      paragraphSpacing: 16,
      textColor: '#3F3F3F',
      justify: true,
      firstLineIndent: false,
      panguSpacing: true,
      cleanEmptyLines: true,
      trimWhitespace: true,
      clearExternalStyles: true,
    },
  );
  const [newPresetName, setNewPresetName] = useState('');

  const handleSelectPreset = (preset: FormatPreset) => {
    setSelectedPresetId(preset.id);
    setRules({ ...preset.rules });
  };

  const handleSaveNewPreset = () => {
    const name = newPresetName.trim();
    if (!name) return;
    const preset: FormatPreset = {
      id: `preset-custom-${Date.now()}`,
      name,
      isBuiltIn: false,
      rules: { ...rules },
    };
    onSavePreset(preset);
    setSelectedPresetId(preset.id);
    setNewPresetName('');
  };

  const updateRule = <K extends keyof FormatRuleConfig>(key: K, value: FormatRuleConfig[K]) => {
    setRules((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto p-3 space-y-3">
      {/* Primary Actions */}
      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          onClick={() => onRunFormat(rules)}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
        >
          <Play className="h-3.5 w-3.5" />
          <span>一键执行全文排版</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSyncThemeColor}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-emerald-600" />
            <span>一键换主题色</span>
          </button>
          <button
            type="button"
            onClick={onClearFormat}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>一键清格式</span>
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">排版方案预设</span>
          <span className="text-[11px] text-slate-400">自动保护 SVG / 代码块 / 卡片</span>
        </div>

        <div className="space-y-1.5">
          {storage.formatPresets.map((preset) => {
            const active = preset.id === selectedPresetId;
            return (
              <div
                key={preset.id}
                className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 cursor-pointer ${
                  active
                    ? 'border-emerald-500 bg-emerald-50/60'
                    : 'border-slate-100 bg-slate-50/70 hover:border-slate-200'
                }`}
                onClick={() => handleSelectPreset(preset)}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-800">{preset.name}</div>
                  {preset.description && (
                    <div className="truncate text-[11px] text-slate-500">{preset.description}</div>
                  )}
                </div>
                {!preset.isBuiltIn && (
                  <button
                    type="button"
                    title="删除预设"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeletePreset(preset.id);
                    }}
                    className="rounded p-1 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex gap-1.5 pt-1">
          <input
            type="text"
            value={newPresetName}
            onChange={(e) => setNewPresetName(e.target.value)}
            placeholder="另存当前参数为预设名称..."
            className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveNewPreset}
            disabled={!newPresetName.trim()}
            className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-900 disabled:opacity-40"
          >
            <Plus className="h-3 w-3" />
            保存
          </button>
        </div>
      </div>

      {/* Typography Sliders */}
      <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2.5">
        <div className="text-xs font-semibold text-slate-700">正文排版参数（不覆盖默认字体栈）</div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>字号</span>
              <span className="font-mono font-medium">{rules.fontSize}px</span>
            </div>
            <input
              type="range"
              min={13}
              max={20}
              step={1}
              value={rules.fontSize}
              onChange={(e) => updateRule('fontSize', Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>行高</span>
              <span className="font-mono font-medium">{rules.lineHeight}</span>
            </div>
            <input
              type="range"
              min={1.4}
              max={2.4}
              step={0.05}
              value={rules.lineHeight}
              onChange={(e) => updateRule('lineHeight', Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>字间距</span>
              <span className="font-mono font-medium">{rules.letterSpacing}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.5}
              step={0.1}
              value={rules.letterSpacing}
              onChange={(e) => updateRule('letterSpacing', Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>段间距</span>
              <span className="font-mono font-medium">{rules.paragraphSpacing}px</span>
            </div>
            <input
              type="range"
              min={8}
              max={32}
              step={2}
              value={rules.paragraphSpacing}
              onChange={(e) => updateRule('paragraphSpacing', Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>
        </div>

        <div className="space-y-1.5 border-t border-slate-100 pt-2 text-xs text-slate-700">
          {[
            { key: 'justify' as const, label: '正文两端对齐（text-align: justify）' },
            { key: 'firstLineIndent' as const, label: '段落首行缩进 2 字符' },
            { key: 'panguSpacing' as const, label: '中英文与数字自动加空格（盘古之白，跳过 URL/代码）' },
            { key: 'cleanEmptyLines' as const, label: '自动清理连续多余空行' },
            { key: 'trimWhitespace' as const, label: '清理段落首尾冗余空格' },
            { key: 'clearExternalStyles' as const, label: '清除 Word / 飞书 / Notion 带入的杂乱底色与 font-family' },
          ].map((item) => (
            <label key={item.key} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rules[item.key]}
                onChange={(e) => updateRule(item.key, e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-600"
              />
              <span className="text-[12px]">{item.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

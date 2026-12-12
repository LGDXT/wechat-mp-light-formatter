import React, { useState } from 'react';
import { Palette, RefreshCw } from 'lucide-react';
import { isValidCssColor, normalizeHex, THEME_COLOR_PRESETS } from '../../utils/color';

interface ThemeColorBarProps {
  primaryColor: string;
  onChangeColor: (hex: string) => void;
  onSyncArticleColor: (nextHex: string) => void;
}

export const ThemeColorBar: React.FC<ThemeColorBarProps> = ({
  primaryColor,
  onChangeColor,
  onSyncArticleColor,
}) => {
  const [customInput, setCustomInput] = useState(primaryColor);

  const handleApplyCustom = () => {
    if (isValidCssColor(customInput)) {
      const hex = normalizeHex(customInput);
      setCustomInput(hex);
      onChangeColor(hex);
    }
  };

  return (
    <div className="border-b border-slate-200 bg-slate-50/80 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Palette className="h-3.5 w-3.5 text-slate-500" />
          <span className="text-[11px] font-medium text-slate-600">主题色</span>
          <div className="flex items-center gap-1">
            {THEME_COLOR_PRESETS.map((preset) => {
              const active = normalizeHex(primaryColor) === normalizeHex(preset.hex);
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={`${preset.name} (${preset.hex})`}
                  onClick={() => {
                    setCustomInput(preset.hex);
                    onChangeColor(preset.hex);
                  }}
                  style={{ backgroundColor: preset.hex }}
                  className={`h-4 w-4 rounded-full border transition-transform ${
                    active
                      ? 'scale-110 border-slate-900 ring-2 ring-slate-300'
                      : 'border-white shadow-sm hover:scale-110'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <button
          type="button"
          title="将正文内已有的旧主题色同步替换为当前主题色"
          onClick={() => onSyncArticleColor(primaryColor)}
          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900"
        >
          <RefreshCw className="h-3 w-3" />
          <span>换正文色</span>
        </button>
      </div>

      <div className="mt-1.5 flex items-center gap-1.5">
        <input
          type="color"
          value={normalizeHex(primaryColor)}
          onChange={(e) => {
            const hex = normalizeHex(e.target.value);
            setCustomInput(hex);
            onChangeColor(hex);
          }}
          className="h-5 w-6 cursor-pointer rounded border border-slate-200 bg-transparent p-0"
        />
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onBlur={handleApplyCustom}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleApplyCustom();
          }}
          placeholder="#07C160"
          className="h-5 w-24 rounded border border-slate-200 bg-white px-1.5 font-mono text-[11px] text-slate-700 focus:border-emerald-500 focus:outline-none"
        />
        <span className="text-[11px] text-slate-400">切换即时预览</span>
      </div>
    </div>
  );
};

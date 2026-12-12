import React, { useRef, useState } from 'react';
import { Palette, Pipette, RefreshCw } from 'lucide-react';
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
  const colorInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedPrimary = normalizeHex(primaryColor);
  const isCustomColor = !THEME_COLOR_PRESETS.some(
    (p) => normalizeHex(p.hex) === normalizedPrimary,
  );

  const handleApplyCustom = () => {
    if (isValidCssColor(customInput)) {
      const hex = normalizeHex(customInput);
      setCustomInput(hex);
      onChangeColor(hex);
    } else {
      setCustomInput(normalizedPrimary);
    }
  };

  return (
    <div className="border-b border-slate-200 bg-slate-50/90 px-3 py-2.5 space-y-2">
      {/* Row 1: Presets + Sync Article Theme Color */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Palette className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-700 shrink-0">主题色</span>
          <div className="flex items-center gap-1">
            {THEME_COLOR_PRESETS.map((preset) => {
              const active = normalizedPrimary === normalizeHex(preset.hex);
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
                      ? 'scale-115 border-slate-900 ring-2 ring-slate-300'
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
          onClick={() => onSyncArticleColor(normalizedPrimary)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 shadow-2xs hover:border-emerald-400 hover:text-emerald-700 shrink-0"
        >
          <RefreshCw className="h-3 w-3" />
          <span>换正文色</span>
        </button>
      </div>

      {/* Row 2: Prominent Custom Color Picker + Hex Input */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => colorInputRef.current?.click()}
          title="打开系统全色域调色盘，自由选择任意颜色"
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
            isCustomColor
              ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
              : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/40'
          }`}
        >
          <span
            style={{
              background:
                'conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
            }}
            className="inline-block h-3.5 w-3.5 rounded-full border border-white shadow-sm shrink-0"
          />
          <Pipette className="h-3 w-3 shrink-0" />
          <span>自定义调色盘</span>
        </button>

        {/* Hidden native full-spectrum color input triggered by the prominent button */}
        <input
          ref={colorInputRef}
          type="color"
          aria-label="自定义主题色"
          value={normalizedPrimary}
          onChange={(e) => {
            const hex = normalizeHex(e.target.value);
            setCustomInput(hex);
            onChangeColor(hex);
          }}
          className="sr-only"
        />

        {/* Live swatch + editable HEX value */}
        <div className="flex flex-1 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5">
          <span
            style={{ backgroundColor: normalizedPrimary }}
            onClick={() => colorInputRef.current?.click()}
            title="点击打开调色盘"
            className="h-3.5 w-3.5 rounded border border-slate-300 cursor-pointer shrink-0"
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
            className="w-full bg-transparent font-mono text-[11px] font-medium text-slate-700 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};

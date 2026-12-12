import React from 'react';
import { Moon, Smartphone } from 'lucide-react';

interface ToolsTabProps {
  onOpenMobilePreview: () => void;
  markdownSection?: React.ReactNode;
  imageBeautifySection?: React.ReactNode;
  clipperSection?: React.ReactNode;
}

export const ToolsTab: React.FC<ToolsTabProps> = ({
  onOpenMobilePreview,
  markdownSection,
  imageBeautifySection,
  clipperSection,
}) => {
  return (
    <div className="flex h-full flex-col space-y-3 overflow-y-auto p-3">
      {/* Mobile + Dark Mode Preview (Phase 2) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Smartphone className="h-3.5 w-3.5 text-emerald-600" />
          <span>手机端与微信深色模式模拟预览</span>
        </div>
        <p className="text-[11px] text-slate-500">
          在 375px 手机视口中实时预览当前正文，内置微信官方 mp-darkmode 算法一键切换深色模式，提前排查低对比度与 SVG 可读性问题。
        </p>
        <button
          type="button"
          onClick={onOpenMobilePreview}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Moon className="h-3.5 w-3.5 text-amber-300" />
          <span>打开手机端 / 深色模式预览</span>
        </button>
      </div>

      {/* Phase 3 Tool Slots */}
      {markdownSection}
      {imageBeautifySection}
      {clipperSection}
    </div>
  );
};

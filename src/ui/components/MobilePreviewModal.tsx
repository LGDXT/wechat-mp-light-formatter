import React, { useEffect, useRef, useState } from 'react';
import { Moon, RefreshCw, Smartphone, Sun, X } from 'lucide-react';
import Darkmode from 'mp-darkmode';
import { sanitizeForWeChat } from '../../utils/sanitizer';

interface MobilePreviewModalProps {
  open: boolean;
  html: string;
  onRefresh: () => void;
  onClose: () => void;
}

export const MobilePreviewModal: React.FC<MobilePreviewModalProps> = ({
  open,
  html,
  onRefresh,
  onClose,
}) => {
  const [darkMode, setDarkMode] = useState(false);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || !contentRef.current) return;
    const container = contentRef.current;
    const clean = sanitizeForWeChat(html || '<p style="color: #888;">当前正文暂无内容</p>', {
      allowSvg: true,
      stripWeChatInternalAttrs: true,
    });
    container.innerHTML = clean;

    if (darkMode) {
      try {
        const nodes = Array.from(container.querySelectorAll('*'));
        if (nodes.length > 0 && typeof Darkmode?.run === 'function') {
          Darkmode.run(nodes, {
            mode: 'dark',
            container,
            needJudgeFirstPage: false,
            defaultLightTextColor: '#191919',
            defaultLightBgColor: '#ffffff',
            defaultDarkTextColor: '#a3a3a3',
            defaultDarkBgColor: '#191919',
          });
        }
      } catch {
        // Graceful fallback if mp-darkmode cannot convert a custom node in isolated Shadow DOM
      }
    }
  }, [open, html, darkMode]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[2147483020] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Toolbar */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <Smartphone className="h-4 w-4 text-emerald-600" />
            <span>手机端预览（375px）</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-normal text-slate-500">
              mp-darkmode 官方算法模拟
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              title="重新读取当前正文"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-3 w-3" />
              刷新
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                darkMode
                  ? 'bg-slate-900 text-amber-300'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {darkMode ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
              <span>{darkMode ? '微信深色模式' : '浅色模式'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 375px Mobile Viewport Frame */}
        <div className="overflow-y-auto bg-slate-100 p-4">
          <div
            style={{
              width: '375px',
              minHeight: '560px',
              backgroundColor: darkMode ? '#191919' : '#FFFFFF',
              color: darkMode ? '#A3A3A3' : '#191919',
            }}
            className="mx-auto rounded-2xl border border-slate-300/80 shadow-md transition-colors"
          >
            {/* Mock Mobile Status Bar */}
            <div
              className={`flex items-center justify-between border-b px-4 py-2 text-[11px] ${
                darkMode
                  ? 'border-neutral-800 text-neutral-400'
                  : 'border-slate-100 text-slate-500'
              }`}
            >
              <span>9:41</span>
              <span className="font-medium">公众号文章预览</span>
              <span>5G</span>
            </div>

            {/* Rendered Article Content */}
            <div
              ref={contentRef}
              className="px-4 py-4 text-[15px] leading-[1.75] break-words"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

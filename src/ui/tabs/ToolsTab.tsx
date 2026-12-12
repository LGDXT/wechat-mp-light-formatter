import React, { useMemo, useState } from 'react';
import {
  FileCode2,
  Image as ImageIcon,
  Moon,
  Scissors,
  Send,
  Smartphone,
} from 'lucide-react';
import type { ImageBeautifyOptions } from '../../formatters/imageBeautifier';
import { convertMarkdownToWeChatHtml } from '../../formatters/markdownFormatter';
import { BUILT_IN_STYLE_TEMPLATES } from '../../templates/styles/builtInStyles';
import { sanitizeForWeChat } from '../../utils/sanitizer';

interface ToolsTabProps {
  primaryColor: string;
  onOpenMobilePreview: () => void;
  onInsertMarkdownHtml: (html: string) => void;
  onBeautifyImages: (options: ImageBeautifyOptions) => void;
  onSaveClippedStyle: (name: string, sanitizedHtml: string) => void;
}

export const ToolsTab: React.FC<ToolsTabProps> = ({
  primaryColor,
  onOpenMobilePreview,
  onInsertMarkdownHtml,
  onBeautifyImages,
  onSaveClippedStyle,
}) => {
  // Markdown state
  const [markdown, setMarkdown] = useState('');
  const [headingTplId, setHeadingTplId] = useState('title-left-bar');
  const [macCodeHeader, setMacCodeHeader] = useState(true);
  const [externalLinksToFootnotes, setExternalLinksToFootnotes] = useState(true);

  // Image beautify state
  const [imgRadius, setImgRadius] = useState<0 | 6 | 12>(6);
  const [imgShadow, setImgShadow] = useState(true);
  const [imgCenter, setImgCenter] = useState(true);
  const [imgCaption, setImgCaption] = useState(false);

  // Local HTML clipper state
  const [clipName, setClipName] = useState('');
  const [clipRawHtml, setClipRawHtml] = useState('');

  const titleTemplates = useMemo(
    () => BUILT_IN_STYLE_TEMPLATES.filter((t) => t.category === 'title'),
    [],
  );

  const sanitizedClipPreview = useMemo(() => {
    if (!clipRawHtml.trim()) return '';
    return sanitizeForWeChat(clipRawHtml, {
      allowSvg: true,
      stripWeChatInternalAttrs: true,
    });
  }, [clipRawHtml]);

  const handleConvertMarkdown = () => {
    if (!markdown.trim()) return;
    const headingTpl = titleTemplates.find((t) => t.id === headingTplId);
    const html = convertMarkdownToWeChatHtml(markdown, {
      primaryColor,
      headingStyleTemplate: headingTpl,
      macCodeHeader,
      externalLinksToFootnotes,
    });
    onInsertMarkdownHtml(html);
  };

  const handleSaveClip = () => {
    if (!sanitizedClipPreview) return;
    const name = clipName.trim() || `剪藏样式 ${new Date().toLocaleTimeString()}`;
    onSaveClippedStyle(name, sanitizedClipPreview);
    setClipName('');
    setClipRawHtml('');
  };

  return (
    <div className="flex h-full flex-col space-y-3 overflow-y-auto p-3">
      {/* 1. Mobile + Dark Mode Preview (Phase 2) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Smartphone className="h-3.5 w-3.5 text-emerald-600" />
          <span>手机端与微信深色模式模拟预览</span>
        </div>
        <p className="text-[11px] text-slate-500">
          375px 手机视口实时预览，集成微信官方 mp-darkmode 算法一键切换深色模式。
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

      {/* 2. Markdown to WeChat Inline HTML (Phase 3) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <FileCode2 className="h-3.5 w-3.5 text-emerald-600" />
          <span>Markdown 粘贴转微信内联排版</span>
        </div>
        <textarea
          rows={4}
          value={markdown}
          onChange={(e) => setMarkdown(e.target.value)}
          placeholder={'粘贴 Markdown 正文（支持标题、列表、引用、表格、代码高亮与外链脚注）...'}
          className="w-full rounded border border-slate-200 p-2 font-mono text-[11px] focus:border-emerald-500 focus:outline-none"
        />

        <div className="space-y-1.5 text-[11px] text-slate-600">
          <label className="flex items-center justify-between gap-2">
            <span>二级标题（H2）样式</span>
            <select
              value={headingTplId}
              onChange={(e) => setHeadingTplId(e.target.value)}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
            >
              {titleTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={macCodeHeader}
              onChange={(e) => setMacCodeHeader(e.target.checked)}
              className="h-3.5 w-3.5 accent-emerald-600"
            />
            <span>代码块显示 macOS 风格顶栏（自动带 overflow-x: auto）</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={externalLinksToFootnotes}
              onChange={(e) => setExternalLinksToFootnotes(e.target.checked)}
              className="h-3.5 w-3.5 accent-emerald-600"
            />
            <span>非微信外链自动转为文末「参考链接」脚注</span>
          </label>
        </div>

        <button
          type="button"
          disabled={!markdown.trim()}
          onClick={handleConvertMarkdown}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
          <span>转换并插入正文</span>
        </button>
      </div>

      {/* 3. One-click Image Beautifier (Phase 3) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <ImageIcon className="h-3.5 w-3.5 text-emerald-600" />
          <span>正文图片一键美化（保护 data-src / data-w）</span>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-600">
          <span>图片圆角</span>
          <div className="inline-flex rounded border border-slate-200 bg-slate-50 p-0.5">
            {([0, 6, 12] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setImgRadius(r)}
                className={`rounded px-2 py-0.5 ${
                  imgRadius === r
                    ? 'bg-white font-medium text-slate-900 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {r}px
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1 text-[11px] text-slate-600">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={imgShadow}
              onChange={(e) => setImgShadow(e.target.checked)}
              className="h-3.5 w-3.5 accent-emerald-600"
            />
            <span>添加柔和阴影（box-shadow）</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={imgCenter}
              onChange={(e) => setImgCenter(e.target.checked)}
              className="h-3.5 w-3.5 accent-emerald-600"
            />
            <span>图片居中对齐</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={imgCaption}
              onChange={(e) => setImgCaption(e.target.checked)}
              className="h-3.5 w-3.5 accent-emerald-600"
            />
            <span>在图片下方自动补充灰色小字图注</span>
          </label>
        </div>

        <button
          type="button"
          onClick={() =>
            onBeautifyImages({
              borderRadiusPx: imgRadius,
              softShadow: imgShadow,
              centerAlign: imgCenter,
              addCaption: imgCaption,
            })
          }
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
        >
          <span>一键美化正文图片</span>
        </button>
      </div>

      {/* 4. Local HTML Snippet Clipper & Sanitizer (Phase 3) */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Scissors className="h-3.5 w-3.5 text-emerald-600" />
          <span>本地 HTML 样式剪藏与清洗器</span>
        </div>
        <p className="text-[11px] text-slate-500">
          粘贴您拥有使用权的局部 HTML 片段，自动剥离微信冗余属性、脚本与 font-family 后保存至本地「我的收藏」。
        </p>
        <input
          type="text"
          value={clipName}
          onChange={(e) => setClipName(e.target.value)}
          placeholder="自定义样式名称（如：团队专用结尾卡）"
          className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
        />
        <textarea
          rows={3}
          value={clipRawHtml}
          onChange={(e) => setClipRawHtml(e.target.value)}
          placeholder="粘贴 HTML 代码片段..."
          className="w-full rounded border border-slate-200 p-2 font-mono text-[11px] focus:border-emerald-500 focus:outline-none"
        />
        {sanitizedClipPreview && (
          <div className="rounded border border-slate-100 bg-slate-50 p-2">
            <div className="mb-1 text-[10px] text-slate-400">清洗后预览：</div>
            <div dangerouslySetInnerHTML={{ __html: sanitizedClipPreview }} />
          </div>
        )}
        <button
          type="button"
          disabled={!sanitizedClipPreview}
          onClick={handleSaveClip}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900 disabled:opacity-40"
        >
          <span>清洗并保存到「我的收藏」</span>
        </button>
      </div>
    </div>
  );
};

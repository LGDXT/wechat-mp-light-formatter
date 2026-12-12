import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import type { ArticleImageItem } from '../../editor-bridge/bridge';
import type { StorageData } from '../../storage/schema';
import { getAllSvgTemplates } from '../../templates/registry';
import { getDefaultSvgValues, type SvgInteractiveTemplate } from '../../templates/svg/types';
import { isWeChatImageUrl, sanitizeForWeChat } from '../../utils/sanitizer';

interface SvgTabProps {
  storage: StorageData;
  onInsertSvgHtml: (html: string, templateName: string) => void;
  onScanArticleImages: () => Promise<ArticleImageItem[]>;
}

export const SvgTab: React.FC<SvgTabProps> = ({
  storage,
  onInsertSvgHtml,
  onScanArticleImages,
}) => {
  const templates = useMemo(
    () => getAllSvgTemplates(storage.installedPacks),
    [storage.installedPacks],
  );

  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id ?? '');
  const selectedTemplate: SvgInteractiveTemplate | undefined = useMemo(
    () => templates.find((t) => t.id === selectedId) ?? templates[0],
    [templates, selectedId],
  );

  const [values, setValues] = useState<Record<string, unknown>>(() =>
    selectedTemplate ? getDefaultSvgValues(selectedTemplate) : {},
  );
  const [previewNonce, setPreviewNonce] = useState(0);
  const [articleImages, setArticleImages] = useState<ArticleImageItem[]>([]);
  const [pickerTarget, setPickerTarget] = useState<{ fieldKey: string; isList: boolean } | null>(
    null,
  );
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (selectedTemplate) {
      setValues(getDefaultSvgValues(selectedTemplate));
      setPreviewNonce((n) => n + 1);
      setPickerTarget(null);
    }
  }, [selectedTemplate?.id]);

  const renderedHtml = useMemo(() => {
    if (!selectedTemplate) return '';
    const raw = selectedTemplate.renderSvgHtml(values, storage.userSettings.primaryColor);
    return sanitizeForWeChat(raw, { allowSvg: true, stripWeChatInternalAttrs: true });
  }, [selectedTemplate, values, storage.userSettings.primaryColor]);

  const handleOpenImagePicker = async (fieldKey: string, isList: boolean) => {
    setPickerTarget({ fieldKey, isList });
    setScanning(true);
    try {
      const imgs = await onScanArticleImages();
      setArticleImages(imgs);
    } finally {
      setScanning(false);
    }
  };

  const handlePickArticleImage = (url: string) => {
    if (!pickerTarget) return;
    if (pickerTarget.isList) {
      const current = Array.isArray(values[pickerTarget.fieldKey])
        ? [...(values[pickerTarget.fieldKey] as string[])]
        : [];
      if (current.length < 6) {
        current.push(url);
        setValues((prev) => ({ ...prev, [pickerTarget.fieldKey]: current }));
      }
    } else {
      setValues((prev) => ({ ...prev, [pickerTarget.fieldKey]: url }));
      setPickerTarget(null);
    }
  };

  if (!selectedTemplate) {
    return <div className="p-4 text-center text-xs text-slate-400">暂无可用 SVG 模板</div>;
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Template Selector Strip */}
      <div className="border-b border-slate-200 bg-white px-3 py-2">
        <div className="mb-1.5 text-[11px] font-medium text-slate-500">选择 SVG 交互模板</div>
        <div className="flex flex-wrap gap-1">
          {templates.map((tpl) => {
            const active = tpl.id === selectedTemplate.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedId(tpl.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tpl.name}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">{selectedTemplate.description}</p>
      </div>

      {/* Scrollable Body: Live Preview + Dynamic Form */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {/* Live Interactive Preview Box */}
        <div className="rounded-lg border border-slate-200 bg-white p-2.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">实时交互预览（可直接点击测试）</span>
            <button
              type="button"
              onClick={() => setPreviewNonce((n) => n + 1)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3 w-3" />
              重置动画
            </button>
          </div>
          <div
            key={previewNonce}
            className="overflow-hidden rounded-md border border-slate-100 bg-slate-50/50 p-2"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        </div>

        {/* Article Image Picker Drawer (inline) */}
        {pickerTarget && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
              <span>从当前正文拾取微信图片（mmbiz.qpic.cn）</span>
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                className="text-[11px] text-slate-500 hover:text-slate-800"
              >
                关闭
              </button>
            </div>
            {scanning ? (
              <div className="py-3 text-center text-[11px] text-slate-500">正在扫描正文图片...</div>
            ) : articleImages.length === 0 ? (
              <div className="py-2 text-[11px] text-slate-500">
                当前正文中未检测到已上传的微信图床图片。请先将图片拖入公众号编辑器正文，再点此拾取。
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {articleImages.map((img) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => handlePickArticleImage(img.url)}
                    className="group overflow-hidden rounded border border-slate-200 bg-white p-0.5 hover:border-emerald-500"
                  >
                    <img
                      src={img.url}
                      alt={img.alt}
                      className="h-14 w-full rounded object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Dynamic Parameter Form */}
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-3">
          <div className="text-xs font-semibold text-slate-700">参数配置</div>
          {selectedTemplate.fields.map((field) => {
            const val = values[field.key];

            if (field.type === 'text') {
              return (
                <label key={field.key} className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600">{field.label}</span>
                  <input
                    type="text"
                    value={String(val ?? '')}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                  />
                </label>
              );
            }

            if (field.type === 'textarea') {
              return (
                <label key={field.key} className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600">{field.label}</span>
                  <textarea
                    rows={3}
                    value={String(val ?? '')}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                  />
                </label>
              );
            }

            if (field.type === 'number') {
              return (
                <label key={field.key} className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600">{field.label}</span>
                  <input
                    type="number"
                    value={Number(val ?? 0)}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: Number(e.target.value) }))
                    }
                    className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                  />
                  {field.hint && <p className="text-[10px] text-slate-400">{field.hint}</p>}
                </label>
              );
            }

            if (field.type === 'color') {
              return (
                <label key={field.key} className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-600">{field.label}</span>
                  <input
                    type="color"
                    value={String(val || storage.userSettings.primaryColor)}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="h-6 w-10 cursor-pointer rounded border border-slate-200"
                  />
                </label>
              );
            }

            if (field.type === 'image') {
              const urlStr = String(val ?? '');
              const invalidDomain = urlStr.trim().length > 0 && !isWeChatImageUrl(urlStr);
              return (
                <div key={field.key} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-600">{field.label}</span>
                    <button
                      type="button"
                      onClick={() => void handleOpenImagePicker(field.key, false)}
                      className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                    >
                      <ImageIcon className="h-3 w-3" />
                      拾取正文图片
                    </button>
                  </div>
                  <input
                    type="url"
                    value={urlStr}
                    placeholder="https://mmbiz.qpic.cn/..."
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                  />
                  {invalidDomain && (
                    <div className="flex items-center gap-1 text-[11px] text-amber-600">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      <span>微信要求 SVG 图片必须使用 mmbiz.qpic.cn 域名，外链将被拦截</span>
                    </div>
                  )}
                </div>
              );
            }

            if (field.type === 'imageList') {
              const list = Array.isArray(val) ? (val as string[]) : [];
              return (
                <div key={field.key} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-600">
                      {field.label}（{list.length}/6）
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleOpenImagePicker(field.key, true)}
                        className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <ImageIcon className="h-3 w-3" />
                        拾取正文图片
                      </button>
                      {list.length < 6 && (
                        <button
                          type="button"
                          onClick={() =>
                            setValues((prev) => ({ ...prev, [field.key]: [...list, ''] }))
                          }
                          className="inline-flex items-center gap-0.5 rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
                        >
                          <Plus className="h-3 w-3" />
                          添加
                        </button>
                      )}
                    </div>
                  </div>
                  {field.hint && <p className="text-[10px] text-slate-400">{field.hint}</p>}

                  <div className="space-y-1.5">
                    {list.map((imgUrl, idx) => {
                      const invalid = imgUrl.trim().length > 0 && !isWeChatImageUrl(imgUrl);
                      return (
                        <div key={idx} className="space-y-0.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="url"
                              value={imgUrl}
                              placeholder={`第 ${idx + 1} 张：https://mmbiz.qpic.cn/...`}
                              onChange={(e) => {
                                const next = [...list];
                                next[idx] = e.target.value;
                                setValues((prev) => ({ ...prev, [field.key]: next }));
                              }}
                              className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs focus:border-emerald-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = list.filter((_, i) => i !== idx);
                                setValues((prev) => ({ ...prev, [field.key]: next }));
                              }}
                              className="rounded p-1 text-slate-400 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {invalid && (
                            <div className="text-[10px] text-amber-600">
                              非微信图床域名（mmbiz.qpic.cn），发送后可能无法显示
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            }

            return null;
          })}
        </div>
      </div>

      {/* Bottom Sticky Insert Button */}
      <div className="border-t border-slate-200 bg-white p-3">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsertSvgHtml(renderedHtml, selectedTemplate.name)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
        >
          <Send className="h-3.5 w-3.5" />
          <span>一键插入当前 SVG 交互组件</span>
        </button>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Heart, Search, Sparkles, Trash2 } from 'lucide-react';
import type { StorageData, UserSettings } from '../../storage/schema';
import { getAllStyleTemplates } from '../../templates/registry';
import type { StyleTemplate } from '../../templates/styles/types';

interface StylesTabProps {
  storage: StorageData;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onToggleFavorite: (templateId: string) => void;
  onDeleteCustom: (id: string) => void;
  onInsertTemplate: (template: StyleTemplate) => void;
}

type CategoryFilter =
  | 'all'
  | 'title'
  | 'card'
  | 'quote'
  | 'divider'
  | 'guide'
  | 'community'
  | 'favorites';

const CATEGORY_LABELS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'title', label: '标题' },
  { id: 'card', label: '卡片' },
  { id: 'quote', label: '引用' },
  { id: 'divider', label: '分割线' },
  { id: 'guide', label: '引导' },
  { id: 'community', label: '社区包' },
  { id: 'favorites', label: '收藏' },
];

const RADIUS_OPTIONS: { id: UserSettings['borderRadius']; label: string }[] = [
  { id: 'none', label: '直角' },
  { id: 'sm', label: '微圆' },
  { id: 'md', label: '中圆' },
  { id: 'lg', label: '大圆' },
];

const TONE_OPTIONS: { id: UserSettings['surfaceTone']; label: string }[] = [
  { id: 'light', label: '浅白' },
  { id: 'subtle', label: '淡底' },
  { id: 'solid', label: '强调' },
];

export const StylesTab: React.FC<StylesTabProps> = ({
  storage,
  onUpdateSettings,
  onToggleFavorite,
  onDeleteCustom,
  onInsertTemplate,
}) => {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [keyword, setKeyword] = useState('');

  const { userSettings, favoriteTemplateIds, customTemplates, installedPacks } = storage;

  const allTemplates = useMemo(
    () => getAllStyleTemplates(customTemplates, installedPacks),
    [customTemplates, installedPacks],
  );

  const filteredTemplates = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return allTemplates.filter((tpl) => {
      if (category === 'favorites') {
        if (!favoriteTemplateIds.includes(tpl.id) && tpl.category !== 'custom') return false;
      } else if (category === 'community') {
        if (!tpl.sourcePackId) return false;
      } else if (category !== 'all') {
        if (tpl.category !== category) return false;
      }

      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [allTemplates, category, keyword, favoriteTemplateIds]);

  return (
    <div className="flex h-full flex-col">
      {/* Search & Variant Controls */}
      <div className="space-y-2 border-b border-slate-200 bg-white px-3 py-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索标题、卡片、金句、引导..."
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1">
          {CATEGORY_LABELS.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Variant Switchers */}
        <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
          <div className="flex items-center gap-1">
            <span className="text-slate-400">圆角</span>
            <div className="inline-flex rounded border border-slate-200 bg-slate-50 p-0.5">
              {RADIUS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ borderRadius: opt.id })}
                  className={`rounded px-1.5 py-0.5 ${
                    userSettings.borderRadius === opt.id
                      ? 'bg-white font-medium text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-slate-400">底纹</span>
            <div className="inline-flex rounded border border-slate-200 bg-slate-50 p-0.5">
              {TONE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ surfaceTone: opt.id })}
                  className={`rounded px-1.5 py-0.5 ${
                    userSettings.surfaceTone === opt.id
                      ? 'bg-white font-medium text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Template Cards List */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {filteredTemplates.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
            没有匹配的样式模板
          </div>
        ) : (
          filteredTemplates.map((tpl) => {
            const isFav = favoriteTemplateIds.includes(tpl.id);
            const previewHtml = tpl.render({
              primaryColor: userSettings.primaryColor,
              borderRadius: userSettings.borderRadius,
              surfaceTone: userSettings.surfaceTone,
            });

            return (
              <div
                key={tpl.id}
                className="group rounded-lg border border-slate-200 bg-white transition-all hover:border-emerald-400 hover:shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 px-2.5 py-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="truncate text-xs font-medium text-slate-700">{tpl.name}</span>
                    {tpl.supportsWrapSelection && (
                      <span
                        title="选中正文文字后点击可直接套用此样式"
                        className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700 shrink-0"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        可套选区
                      </span>
                    )}
                    {tpl.sourcePackId && (
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] text-indigo-600 shrink-0">
                        社区
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title={isFav ? '取消收藏' : '收藏样式'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(tpl.id);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-500"
                    >
                      <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>
                    {tpl.category === 'custom' && (
                      <button
                        type="button"
                        title="删除本地剪藏样式"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCustom(tpl.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Inline Preview Area — click to insert */}
                <div
                  role="button"
                  tabIndex={0}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onInsertTemplate(tpl)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onInsertTemplate(tpl);
                    }
                  }}
                  className="cursor-pointer px-3 py-2 transition-colors hover:bg-slate-50/70"
                  title="点击插入光标处（若已选中文字将自动包裹）"
                >
                  <div
                    className="pointer-events-none origin-top-left overflow-hidden"
                    dangerouslySetInnerHTML={{ __html: previewHtml }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

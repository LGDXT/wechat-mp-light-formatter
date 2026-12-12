import { borderRadiusToPx, normalizeHex, tintHex } from '../../utils/color';
import type { StyleTemplate, StyleVariantOptions } from './types';

function resolveSurface(
  primaryColor: string,
  tone: StyleVariantOptions['surfaceTone'] = 'subtle',
): { bg: string; border: string; fg: string; mutedFg: string } {
  const color = normalizeHex(primaryColor);
  if (tone === 'solid') {
    return {
      bg: color,
      border: color,
      fg: '#FFFFFF',
      mutedFg: tintHex(color, 0.85),
    };
  }
  if (tone === 'light') {
    return {
      bg: '#FFFFFF',
      border: tintHex(color, 0.55),
      fg: '#2B2B2B',
      mutedFg: '#666666',
    };
  }
  // subtle (default)
  return {
    bg: tintHex(color, 0.92),
    border: tintHex(color, 0.65),
    fg: '#2B2B2B',
    mutedFg: '#595959',
  };
}

export const BUILT_IN_STYLE_TEMPLATES: StyleTemplate[] = [
  // ==================== 标题（8 款） ====================
  {
    id: 'title-left-bar',
    name: '左竖线简约标题',
    category: 'title',
    tags: ['标题', '简约', '竖线'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'sm', surfaceTone = 'subtle' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const bg = surfaceTone === 'subtle' ? tintHex(color, 0.94) : 'transparent';
      const text = content || '一、核心观点与章节标题';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0 14px; padding: 6px 12px; border-left: 4px solid ${color}; background-color: ${bg}; border-radius: 0 ${radius} ${radius} 0; box-sizing: border-box;"><p style="margin: 0; font-size: 17px; font-weight: 700; line-height: 1.5; color: #222222; letter-spacing: 0.5px;">${text}</p></section>`;
    },
  },
  {
    id: 'title-number-pill',
    name: '序号胶囊标题',
    category: 'title',
    tags: ['标题', '序号', '胶囊'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'lg' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadius === 'none' ? '0px' : '999px';
      const text = content || '章节核心主题说明';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0 14px; display: flex; align-items: center; gap: 10px; box-sizing: border-box;"><span style="display: inline-block; padding: 2px 10px; background-color: ${color}; color: #FFFFFF; font-size: 13px; font-weight: 700; line-height: 1.5; border-radius: ${radius}; letter-spacing: 0.5px; flex-shrink: 0;">01</span><span style="font-size: 17px; font-weight: 700; line-height: 1.5; color: #222222; letter-spacing: 0.4px;">${text}</span></section>`;
    },
  },
  {
    id: 'title-highlight-block',
    name: '色块底纹高亮标题',
    category: 'title',
    tags: ['标题', '色块', '高亮'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'sm', surfaceTone = 'solid' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const isSolid = surfaceTone === 'solid';
      const bg = isSolid ? color : tintHex(color, 0.88);
      const fg = isSolid ? '#FFFFFF' : color;
      const text = content || '重点章节小标题';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0 14px; box-sizing: border-box;"><span style="display: inline-block; padding: 5px 14px; background-color: ${bg}; color: ${fg}; border-radius: ${radius}; font-size: 16px; font-weight: 700; line-height: 1.5; letter-spacing: 0.6px;">${text}</span></section>`;
    },
  },
  {
    id: 'title-center-lines',
    name: '居中上下细线标题',
    category: 'title',
    tags: ['标题', '居中', '文艺'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor }) => {
      const color = normalizeHex(primaryColor);
      const lineTint = tintHex(color, 0.55);
      const text = content || '居中优雅章节标题';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 24px 0 16px; text-align: center; box-sizing: border-box;"><section style="display: inline-block; padding: 6px 18px; border-top: 1px solid ${lineTint}; border-bottom: 1px solid ${lineTint};"><p style="margin: 0; font-size: 17px; font-weight: 700; line-height: 1.5; color: ${color}; letter-spacing: 1px;">${text}</p></section></section>`;
    },
  },
  {
    id: 'title-dual-badge',
    name: '双色微标标题',
    category: 'title',
    tags: ['标题', '微标', '现代'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'sm' }) => {
      const color = normalizeHex(primaryColor);
      const accent = tintHex(color, 0.72);
      const radius = borderRadiusToPx(borderRadius);
      const text = content || '方法论与实操步骤';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0 14px; display: flex; align-items: center; gap: 8px; box-sizing: border-box;"><span style="display: inline-block; width: 10px; height: 10px; background-color: ${color}; border-radius: ${radius}; flex-shrink: 0;"></span><span style="display: inline-block; width: 6px; height: 6px; background-color: ${accent}; border-radius: ${radius}; flex-shrink: 0;"></span><span style="font-size: 17px; font-weight: 700; line-height: 1.5; color: #222222; letter-spacing: 0.4px;">${text}</span></section>`;
    },
  },
  {
    id: 'title-slash-minimal',
    name: '斜杠极简标题',
    category: 'title',
    tags: ['标题', '斜杠', '极简'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor }) => {
      const color = normalizeHex(primaryColor);
      const text = content || '极简干货要点';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0 14px; box-sizing: border-box;"><p style="margin: 0; font-size: 17px; font-weight: 700; line-height: 1.5; color: #222222; letter-spacing: 0.5px;"><span style="color: ${color}; margin-right: 6px; font-weight: 800;">//</span>${text}</p></section>`;
    },
  },
  {
    id: 'title-gradient-underline',
    name: '渐变下划线标题',
    category: 'title',
    tags: ['标题', '下划线', '渐变'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor }) => {
      const color = normalizeHex(primaryColor);
      const fade = tintHex(color, 0.85);
      const text = content || '趋势洞察与关键结论';
      // Gradient is applied ONLY on the non-text decorative bar (WeChat dark-mode spec §4)
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0 14px; box-sizing: border-box;"><p style="margin: 0 0 6px; font-size: 17px; font-weight: 700; line-height: 1.5; color: #222222; letter-spacing: 0.5px;">${text}</p><section style="height: 3px; width: 72px; border-radius: 2px; background: linear-gradient(90deg, ${color}, ${fade});"></section></section>`;
    },
  },
  {
    id: 'title-box-number',
    name: '方框编号标题',
    category: 'title',
    tags: ['标题', '编号', '方框'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'sm' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const text = content || '第一部分：背景与目标';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0 14px; display: flex; align-items: center; gap: 10px; box-sizing: border-box;"><span style="display: inline-block; min-width: 26px; height: 26px; line-height: 24px; text-align: center; border: 1.5px solid ${color}; color: ${color}; font-size: 13px; font-weight: 700; border-radius: ${radius}; box-sizing: border-box; flex-shrink: 0;">01</span><span style="font-size: 17px; font-weight: 700; line-height: 1.5; color: #222222; letter-spacing: 0.4px;">${text}</span></section>`;
    },
  },

  // ==================== 卡片与引用（6 款） ====================
  {
    id: 'quote-left-border',
    name: '左边框简约引用块',
    category: 'quote',
    tags: ['引用', '简约', '金句'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'sm', surfaceTone = 'subtle' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const bg = surfaceTone === 'light' ? '#F8F9FA' : tintHex(color, 0.94);
      const text =
        content || '好的排版不是为了炫技，而是为了降低读者的阅读阻力，让核心观点自然浮现。';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 16px 0; padding: 12px 16px; border-left: 3px solid ${color}; background-color: ${bg}; border-radius: 0 ${radius} ${radius} 0; box-sizing: border-box;"><p style="margin: 0; font-size: 14px; line-height: 1.75; color: #555555; letter-spacing: 0.4px;">${text}</p></section>`;
    },
  },
  {
    id: 'card-tips-box',
    name: '浅色底纹 Tips 提示卡',
    category: 'card',
    tags: ['卡片', '提示', 'Tips'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'md', surfaceTone = 'subtle' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const surface = resolveSurface(color, surfaceTone === 'solid' ? 'subtle' : surfaceTone);
      const text =
        content || '这里填写实用小贴士、注意事项或补充说明，帮助读者快速抓住操作关键点。';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 18px 0; padding: 14px 16px; background-color: ${surface.bg}; border: 1px solid ${surface.border}; border-radius: ${radius}; box-sizing: border-box;"><p style="margin: 0 0 8px; font-size: 14px; font-weight: 700; color: ${color}; letter-spacing: 0.5px;">💡 实用提示</p><p style="margin: 0; font-size: 14px; line-height: 1.75; color: ${surface.fg}; letter-spacing: 0.4px;">${text}</p></section>`;
    },
  },
  {
    id: 'quote-double-mark',
    name: '双引号金句卡',
    category: 'quote',
    tags: ['引用', '金句', '双引号'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'md', surfaceTone = 'subtle' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const bg = surfaceTone === 'light' ? '#FFFFFF' : tintHex(color, 0.94);
      const border = tintHex(color, 0.72);
      const text = content || '长期主义的本质，是把一件有价值的小事持续做深、做透。';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 18px 0; padding: 16px 20px; background-color: ${bg}; border: 1px solid ${border}; border-radius: ${radius}; box-sizing: border-box;"><p style="margin: 0 0 4px; font-size: 26px; line-height: 1; font-weight: 700; color: ${color};">“</p><p style="margin: 0; font-size: 15px; line-height: 1.8; color: #333333; letter-spacing: 0.5px;">${text}</p><p style="margin: 4px 0 0; text-align: right; font-size: 26px; line-height: 1; font-weight: 700; color: ${color};">”</p></section>`;
    },
  },
  {
    id: 'card-bordered-frame',
    name: '虚线 / 实线内容框',
    category: 'card',
    tags: ['卡片', '边框', '内容框'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'md', surfaceTone = 'light' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const borderStyle = surfaceTone === 'light' ? 'dashed' : 'solid';
      const bg = surfaceTone === 'subtle' ? tintHex(color, 0.95) : '#FFFFFF';
      const text =
        content || '将核心结论、案例复盘或重要清单放入边框卡片中，能有效提升段落节奏感。';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 18px 0; padding: 16px; background-color: ${bg}; border: 1.5px ${borderStyle} ${tintHex(color, 0.45)}; border-radius: ${radius}; box-sizing: border-box;"><p style="margin: 0; font-size: 15px; line-height: 1.8; color: #333333; letter-spacing: 0.5px;">${text}</p></section>`;
    },
  },
  {
    id: 'card-numbered-list',
    name: '序号要点列表卡',
    category: 'card',
    tags: ['卡片', '清单', '要点'],
    author: 'built-in',
    supportsWrapSelection: false,
    render: ({ primaryColor, borderRadius = 'md', surfaceTone = 'subtle' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const bg = surfaceTone === 'light' ? '#FFFFFF' : tintHex(color, 0.94);
      const border = tintHex(color, 0.72);
      const badgeBg = tintHex(color, 0.84);
      const rows = [
        '明确目标读者与文章核心问题，先给结论再展开论据。',
        '控制单段长度在 3~5 行以内，善用小标题和要点卡片分层。',
        '发布前使用深色模式预览检查对比度，确保手机端阅读舒适。',
      ];
      const itemsHtml = rows
        .map(
          (row, idx) =>
            `<section style="display: flex; align-items: flex-start; gap: 10px; margin-top: ${idx === 0 ? '0' : '10px'};"><span style="display: inline-block; min-width: 22px; height: 22px; line-height: 22px; text-align: center; background-color: ${badgeBg}; color: ${color}; font-size: 12px; font-weight: 700; border-radius: 50%; flex-shrink: 0;">${idx + 1}</span><p style="margin: 0; font-size: 14px; line-height: 1.7; color: #333333;">${row}</p></section>`,
        )
        .join('');
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 18px 0; padding: 16px; background-color: ${bg}; border: 1px solid ${border}; border-radius: ${radius}; box-sizing: border-box;">${itemsHtml}</section>`;
    },
  },
  {
    id: 'card-two-column-compare',
    name: '双栏对比卡',
    category: 'card',
    tags: ['卡片', '对比', '双栏'],
    author: 'built-in',
    supportsWrapSelection: false,
    render: ({ primaryColor, borderRadius = 'md' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const positiveBg = tintHex(color, 0.92);
      const positiveBorder = tintHex(color, 0.65);
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 18px 0; display: flex; gap: 10px; box-sizing: border-box;"><section style="flex: 1; padding: 12px; background-color: ${positiveBg}; border: 1px solid ${positiveBorder}; border-radius: ${radius}; box-sizing: border-box;"><p style="margin: 0 0 6px; font-size: 14px; font-weight: 700; color: ${color};">✓ 推荐做法</p><p style="margin: 0; font-size: 13px; line-height: 1.65; color: #333333;">结构清晰、留白舒适、重点突出，兼顾浅色与深色模式可读性。</p></section><section style="flex: 1; padding: 12px; background-color: #F7F7F7; border: 1px solid #E2E2E2; border-radius: ${radius}; box-sizing: border-box;"><p style="margin: 0 0 6px; font-size: 14px; font-weight: 700; color: #666666;">✕ 常见误区</p><p style="margin: 0; font-size: 13px; line-height: 1.65; color: #555555;">堆砌多种花哨字体、大段无分段文字、高饱和底色刺眼。</p></section></section>`;
    },
  },

  // ==================== 辅助组件（5 款） ====================
  {
    id: 'divider-gradient-line',
    name: '渐变细线分割线',
    category: 'divider',
    tags: ['分割线', '渐变', '极简'],
    author: 'built-in',
    supportsWrapSelection: false,
    render: ({ primaryColor }) => {
      const color = normalizeHex(primaryColor);
      const transparentTint = tintHex(color, 0.95);
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0; padding: 4px 0; box-sizing: border-box;"><section style="height: 2px; background: linear-gradient(90deg, ${transparentTint}, ${color}, ${transparentTint}); border-radius: 1px;"></section></section>`;
    },
  },
  {
    id: 'divider-dots',
    name: '圆点装饰分割线',
    category: 'divider',
    tags: ['分割线', '圆点', '轻量'],
    author: 'built-in',
    supportsWrapSelection: false,
    render: ({ primaryColor }) => {
      const color = normalizeHex(primaryColor);
      const soft = tintHex(color, 0.55);
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 22px 0; text-align: center; line-height: 1; box-sizing: border-box;"><span style="display: inline-block; width: 6px; height: 6px; border-radius: 50%; background-color: ${soft}; margin: 0 6px;"></span><span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background-color: ${color}; margin: 0 6px;"></span><span style="display: inline-block; width: 6px; height: 6px; border-radius: 50%; background-color: ${soft}; margin: 0 6px;"></span></section>`;
    },
  },
  {
    id: 'divider-center-text',
    name: '文字居中分割线',
    category: 'divider',
    tags: ['分割线', '文字', '过渡'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor }) => {
      const color = normalizeHex(primaryColor);
      const line = tintHex(color, 0.65);
      const text = content || '写在后面';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 24px 0; display: flex; align-items: center; gap: 12px; box-sizing: border-box;"><section style="flex: 1; height: 1px; background-color: ${line};"></section><span style="font-size: 13px; color: ${color}; letter-spacing: 1.5px; font-weight: 600; flex-shrink: 0;">${text}</span><section style="flex: 1; height: 1px; background-color: ${line};"></section></section>`;
    },
  },
  {
    id: 'guide-lead-summary',
    name: '文首导读摘要框',
    category: 'guide',
    tags: ['引导', '导读', '摘要'],
    author: 'built-in',
    supportsWrapSelection: true,
    render: ({ content, primaryColor, borderRadius = 'md' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const bg = tintHex(color, 0.94);
      const text =
        content || '本文预计阅读 3 分钟，将带你系统拆解核心思路、落地方法与避坑清单，建议先收藏再细读。';
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 14px 0 22px; padding: 14px 16px; background-color: ${bg}; border-radius: ${radius}; border-top: 2px solid ${color}; box-sizing: border-box;"><p style="margin: 0 0 6px; font-size: 13px; font-weight: 700; color: ${color}; letter-spacing: 1px;">导读 · 摘要</p><p style="margin: 0; font-size: 14px; line-height: 1.75; color: #4A4A4A; letter-spacing: 0.4px;">${text}</p></section>`;
    },
  },
  {
    id: 'guide-footer-cta',
    name: '文末点赞 / 在看 / 分享引导卡',
    category: 'guide',
    tags: ['引导', '文末', '点赞', '在看', '关注'],
    author: 'built-in',
    supportsWrapSelection: false,
    render: ({ primaryColor, borderRadius = 'md' }) => {
      const color = normalizeHex(primaryColor);
      const radius = borderRadiusToPx(borderRadius);
      const bg = tintHex(color, 0.94);
      const border = tintHex(color, 0.68);
      return `<section data-wx-fmt-block="style" data-wx-fmt-role="primary" style="margin: 26px 0 12px; padding: 16px 18px; background-color: ${bg}; border: 1px solid ${border}; border-radius: ${radius}; text-align: center; box-sizing: border-box;"><p style="margin: 0 0 6px; font-size: 15px; font-weight: 700; color: ${color}; letter-spacing: 0.6px;">感谢阅读到这里</p><p style="margin: 0; font-size: 13px; line-height: 1.75; color: #555555;">如果这篇文章对你有启发，欢迎顺手点个「点赞」「在看」或「分享」给身边的朋友，也欢迎点击上方蓝字关注我们。</p></section>`;
    },
  },
];

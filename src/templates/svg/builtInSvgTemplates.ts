import { normalizeHex, tintHex } from '../../utils/color';
import { escapeHtml, isWeChatImageUrl } from '../../utils/sanitizer';
import type { SvgInteractiveTemplate } from './types';

function strVal(values: Record<string, unknown>, key: string, fallback: string): string {
  const v = values[key];
  return typeof v === 'string' && v.trim() ? v.trim() : fallback;
}

function numVal(
  values: Record<string, unknown>,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const n = Number(values[key]);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function imageListVal(values: Record<string, unknown>, key: string): string[] {
  const v = values[key];
  if (!Array.isArray(v)) return [];
  return v
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 6);
}

function wrapLines(text: string, maxCharsPerLine: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    let idx = 0;
    while (idx < para.length) {
      lines.push(para.slice(idx, idx + maxCharsPerLine));
      idx += maxCharsPerLine;
    }
  }
  return lines.slice(0, 8);
}

export const BUILT_IN_SVG_TEMPLATES: SvgInteractiveTemplate[] = [
  // 1. 点击展开 / 收起卡片
  {
    id: 'svg-click-expand',
    name: '点击展开 / 揭晓卡片',
    category: 'expand',
    description: '点击封面条平滑展开隐藏文案或答案，适合剧透保护、问答揭晓与长说明折叠。',
    fields: [
      {
        key: 'coverTitle',
        label: '封面引导文案',
        type: 'text',
        defaultValue: '点击此处展开查看隐藏答案 ↓',
        required: true,
      },
      {
        key: 'hiddenTitle',
        label: '展开后小标题',
        type: 'text',
        defaultValue: '揭晓结果',
      },
      {
        key: 'hiddenBody',
        label: '展开后正文内容',
        type: 'textarea',
        defaultValue:
          '这里是隐藏的正文内容。适合放置思考题答案、剧透保护说明或补充参考资料，点击封面后即可平滑展开阅读。',
        required: true,
      },
    ],
    renderSvgHtml: (values, primaryColor) => {
      const color = normalizeHex(primaryColor);
      const softBg = tintHex(color, 0.93);
      const borderColor = tintHex(color, 0.65);
      const coverTitle = escapeHtml(strVal(values, 'coverTitle', '点击此处展开查看隐藏答案 ↓'));
      const hiddenTitle = escapeHtml(strVal(values, 'hiddenTitle', '揭晓结果'));
      const hiddenBody = strVal(
        values,
        'hiddenBody',
        '这里是隐藏的正文内容，点击封面后平滑展开。',
      );
      const lines = wrapLines(hiddenBody, 22);
      const expandedHeight = Math.max(150, 76 + lines.length * 22);

      const textSpans = lines
        .map(
          (line, idx) =>
            `<text x="18" y="${96 + idx * 22}" fill="#333333" font-size="14">${escapeHtml(line)}</text>`,
        )
        .join('');

      return `<section data-wx-fmt-svg="expand" data-ignore-width="true" style="margin: 18px 0; text-align: center; box-sizing: border-box;"><svg viewBox="0 0 360 ${expandedHeight}" width="100%" style="display: block; max-width: 100%; border-radius: 10px; overflow: hidden; background-color: ${softBg}; border: 1px solid ${borderColor};" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="360" height="52" fill="${color}" /><text x="180" y="31" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="700">${coverTitle}</text><g opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.35s" begin="touchstart; click" fill="freeze" /><rect x="0" y="52" width="360" height="${expandedHeight - 52}" fill="${softBg}" /><text x="18" y="76" fill="${color}" font-size="14" font-weight="700">${hiddenTitle}</text>${textSpans}</g><rect x="0" y="0" width="360" height="${expandedHeight}" fill="transparent" style="cursor: pointer;"><animate attributeName="height" from="52" to="${expandedHeight}" dur="0.35s" begin="touchstart; click" fill="freeze" /></rect></svg></section>`;
    },
  },

  // 2. 左右滑动多图画廊
  {
    id: 'svg-horizontal-gallery',
    name: '左右滑动多图画廊',
    category: 'gallery',
    description: '横向滑动浏览 2~6 张图片与配文，自动添加微信宽度豁免属性 data-ignore-width。',
    fields: [
      {
        key: 'hintText',
        label: '顶部滑动提示',
        type: 'text',
        defaultValue: '← 左右滑动查看更多图片 →',
      },
      {
        key: 'images',
        label: '图片列表（2~6 张微信图床链接）',
        type: 'imageList',
        defaultValue: [],
        hint: '建议先上传图片到正文，再点击「拾取正文图片」一键填入合法 mmbiz.qpic.cn 链接',
      },
      {
        key: 'captions',
        label: '配文说明（每行对应一张图，可选）',
        type: 'textarea',
        defaultValue: '图 1：第一张精选画面\n图 2：第二张细节展示\n图 3：第三张对比效果',
      },
    ],
    renderSvgHtml: (values, primaryColor) => {
      const color = normalizeHex(primaryColor);
      const softBg = tintHex(color, 0.94);
      const borderColor = tintHex(color, 0.7);
      const hintText = escapeHtml(strVal(values, 'hintText', '← 左右滑动查看更多图片 →'));
      const rawImages = imageListVal(values, 'images');
      const captions = strVal(values, 'captions', '')
        .split(/\r?\n/)
        .map((s) => s.trim());

      const count = Math.max(2, rawImages.length || 3);
      const cardsHtml = Array.from({ length: count })
        .map((_, idx) => {
          const url = rawImages[idx] ?? '';
          const caption = escapeHtml(captions[idx] || `图 ${idx + 1}`);
          const hasValidImg = isWeChatImageUrl(url);
          const mediaHtml = hasValidImg
            ? `<img src="${escapeHtml(url)}" data-src="${escapeHtml(url)}" alt="${caption}" style="display: block; width: 100%; height: 180px; object-fit: cover; border-radius: 6px;" />`
            : `<section style="display: flex; align-items: center; justify-content: center; width: 100%; height: 180px; background-color: ${softBg}; border: 1px dashed ${borderColor}; border-radius: 6px; color: ${color}; font-size: 13px;">图片占位 #${idx + 1}（请拾取正文微信图片）</section>`;
          return `<section style="display: inline-block; width: 260px; vertical-align: top; margin-right: 12px; padding: 10px; background-color: #FFFFFF; border: 1px solid ${borderColor}; border-radius: 8px; white-space: normal; box-sizing: border-box;">${mediaHtml}<p style="margin: 8px 0 0; font-size: 13px; line-height: 1.5; color: #444444; text-align: center;">${caption}</p></section>`;
        })
        .join('');

      return `<section data-wx-fmt-svg="gallery" data-ignore-width="true" style="margin: 18px 0; box-sizing: border-box;"><p style="margin: 0 0 8px; text-align: center; font-size: 12px; color: ${color}; letter-spacing: 0.6px;">${hintText}</p><section data-ignore-width="true" style="overflow-x: auto; -webkit-overflow-scrolling: touch; white-space: nowrap; padding: 4px 2px 10px; box-sizing: border-box;">${cardsHtml}</section></section>`;
    },
  },

  // 3. 点击切换图片 / 翻牌揭晓
  {
    id: 'svg-click-flip',
    name: '点击切换 / 翻牌揭晓',
    category: 'switch',
    description: '点击正面卡片或图片平滑切换至背面揭晓内容，适合前后对比、盲盒揭晓。',
    fields: [
      {
        key: 'frontLabel',
        label: '正面文案',
        type: 'text',
        defaultValue: '点击翻开卡片，查看背面对比 ✨',
        required: true,
      },
      {
        key: 'frontImage',
        label: '正面图片（可选，微信图床链接）',
        type: 'image',
        defaultValue: '',
      },
      {
        key: 'backLabel',
        label: '背面揭晓文案',
        type: 'text',
        defaultValue: '🎉 揭晓：这就是隐藏在背后的惊喜结果！',
        required: true,
      },
      {
        key: 'backImage',
        label: '背面图片（可选，微信图床链接）',
        type: 'image',
        defaultValue: '',
      },
    ],
    renderSvgHtml: (values, primaryColor) => {
      const color = normalizeHex(primaryColor);
      const softBg = tintHex(color, 0.92);
      const borderColor = tintHex(color, 0.62);
      const frontLabel = escapeHtml(strVal(values, 'frontLabel', '点击翻开卡片，查看背面对比 ✨'));
      const backLabel = escapeHtml(strVal(values, 'backLabel', '🎉 揭晓：这就是隐藏在背后的惊喜结果！'));
      const frontImg = strVal(values, 'frontImage', '');
      const backImg = strVal(values, 'backImage', '');

      const backContent = isWeChatImageUrl(backImg)
        ? `<image href="${escapeHtml(backImg)}" x="0" y="0" width="360" height="200" preserveAspectRatio="xMidYMid slice" /><rect x="0" y="156" width="360" height="44" fill="#1F2937" fill-opacity="0.72" /><text x="180" y="183" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="600">${backLabel}</text>`
        : `<rect x="0" y="0" width="360" height="200" fill="${softBg}" /><text x="180" y="92" text-anchor="middle" fill="${color}" font-size="13" font-weight="700">BACK · 揭晓</text><text x="180" y="122" text-anchor="middle" fill="#222222" font-size="15" font-weight="600">${backLabel}</text>`;

      const frontContent = isWeChatImageUrl(frontImg)
        ? `<image href="${escapeHtml(frontImg)}" x="0" y="0" width="360" height="200" preserveAspectRatio="xMidYMid slice" /><rect x="0" y="156" width="360" height="44" fill="${color}" fill-opacity="0.88" /><text x="180" y="183" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="700">${frontLabel}</text>`
        : `<rect x="0" y="0" width="360" height="200" fill="${color}" /><text x="180" y="90" text-anchor="middle" fill="#FFFFFF" font-size="12" opacity="0.85">FRONT · 点击交互</text><text x="180" y="120" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="700">${frontLabel}</text>`;

      return `<section data-wx-fmt-svg="switch" data-ignore-width="true" style="margin: 18px 0; text-align: center; box-sizing: border-box;"><svg viewBox="0 0 360 200" width="100%" style="display: block; max-width: 100%; border-radius: 10px; overflow: hidden; border: 1px solid ${borderColor}; cursor: pointer;" xmlns="http://www.w3.org/2000/svg"><g>${backContent}</g><g opacity="1">${frontContent}<animate attributeName="opacity" from="1" to="0" dur="0.35s" begin="touchstart; click" fill="freeze" /></g></svg></section>`;
    },
  },

  // 4. 纵向滑动容器
  {
    id: 'svg-vertical-scroll',
    name: '纵向滑动长内容框',
    category: 'scroll',
    description: '固定高度框内上下滑动浏览长清单、长对话记录或长参考资料，避免正文过长。',
    fields: [
      {
        key: 'headerTitle',
        label: '顶部标题栏',
        type: 'text',
        defaultValue: '上下滑动阅读完整清单 ↕',
        required: true,
      },
      {
        key: 'boxHeight',
        label: '容器可视高度（px）',
        type: 'number',
        defaultValue: 220,
        hint: '建议 180~360px',
      },
      {
        key: 'bodyText',
        label: '长文本内容（支持多行换行）',
        type: 'textarea',
        defaultValue:
          '01. 第一条要点：保持每个段落简洁，控制阅读节奏。\n02. 第二条要点：合理使用标题与引用卡片划分层次。\n03. 第三条要点：检查图片清晰度与图注统一风格。\n04. 第四条要点：在手机端浅色与深色模式下分别预览。\n05. 第五条要点：检查外链是否已转为文末脚注提示。\n06. 第六条要点：发布前再次核对错别字与标点符号。',
        required: true,
      },
    ],
    renderSvgHtml: (values, primaryColor) => {
      const color = normalizeHex(primaryColor);
      const softBg = tintHex(color, 0.94);
      const borderColor = tintHex(color, 0.68);
      const title = escapeHtml(strVal(values, 'headerTitle', '上下滑动阅读完整清单 ↕'));
      const height = numVal(values, 'boxHeight', 220, 140, 460);
      const lines = strVal(values, 'bodyText', '')
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0);

      const paragraphsHtml = lines
        .map(
          (line) =>
            `<p style="margin: 0 0 10px; font-size: 14px; line-height: 1.75; color: #333333;">${escapeHtml(line)}</p>`,
        )
        .join('');

      return `<section data-wx-fmt-svg="scroll" style="margin: 18px 0; border: 1px solid ${borderColor}; border-radius: 10px; overflow: hidden; background-color: #FFFFFF; box-sizing: border-box;"><section style="padding: 8px 14px; background-color: ${softBg}; border-bottom: 1px solid ${borderColor};"><p style="margin: 0; font-size: 13px; font-weight: 700; color: ${color};">${title}</p></section><section style="height: ${height}px; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 12px 14px; box-sizing: border-box;">${paragraphsHtml}</section></section>`;
    },
  },

  // 5. 多 Tab / 选项点击切换卡片
  {
    id: 'svg-multi-tabs',
    name: '多 Tab 点击切换卡片',
    category: 'tabs',
    description: '点击上方不同标签切换展示对应面板内容，适合日程表、多方案对比。',
    fields: [
      { key: 'tab1Title', label: '标签 1 名称', type: 'text', defaultValue: '方案一' },
      {
        key: 'tab1Body',
        label: '标签 1 内容',
        type: 'textarea',
        defaultValue: '轻量极简风：适合效率工具、深度干货与产品复盘文章。',
      },
      { key: 'tab2Title', label: '标签 2 名称', type: 'text', defaultValue: '方案二' },
      {
        key: 'tab2Body',
        label: '标签 2 内容',
        type: 'textarea',
        defaultValue: '互动引导风：结合点击展开与滑动画廊，提高读者停留时长。',
      },
      { key: 'tab3Title', label: '标签 3 名称', type: 'text', defaultValue: '方案三' },
      {
        key: 'tab3Body',
        label: '标签 3 内容',
        type: 'textarea',
        defaultValue: '社区生态风：通过声明式 JSON 模板包一键扩展团队专属视觉规范。',
      },
    ],
    renderSvgHtml: (values, primaryColor) => {
      const color = normalizeHex(primaryColor);
      const softBg = tintHex(color, 0.93);
      const borderColor = tintHex(color, 0.65);

      const tabs = [
        {
          title: escapeHtml(strVal(values, 'tab1Title', '方案一')),
          lines: wrapLines(strVal(values, 'tab1Body', '方案一详细说明'), 21),
        },
        {
          title: escapeHtml(strVal(values, 'tab2Title', '方案二')),
          lines: wrapLines(strVal(values, 'tab2Body', '方案二详细说明'), 21),
        },
        {
          title: escapeHtml(strVal(values, 'tab3Title', '方案三')),
          lines: wrapLines(strVal(values, 'tab3Body', '方案三详细说明'), 21),
        },
      ];

      const renderPanelText = (lines: string[]) =>
        lines
          .map(
            (l, i) =>
              `<text x="18" y="${84 + i * 22}" fill="#333333" font-size="14">${escapeHtml(l)}</text>`,
          )
          .join('');

      // Pure declarative SMIL: each tab button overlays a panel that activates on touchstart; click
      return `<section data-wx-fmt-svg="tabs" data-ignore-width="true" style="margin: 18px 0; box-sizing: border-box;"><svg viewBox="0 0 360 190" width="100%" style="display: block; max-width: 100%; border-radius: 10px; border: 1px solid ${borderColor}; background-color: #FFFFFF; overflow: hidden;" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="360" height="44" fill="${softBg}" /><rect x="0" y="44" width="360" height="146" fill="#FFFFFF" /><g><rect x="0" y="0" width="120" height="44" fill="${color}" /><text x="60" y="27" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="700">${tabs[0]!.title}</text>${renderPanelText(tabs[0]!.lines)}</g><g style="cursor: pointer;"><rect x="120" y="0" width="120" height="44" fill="transparent" /><text x="180" y="27" text-anchor="middle" fill="${color}" font-size="13" font-weight="600">${tabs[1]!.title}</text><g opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.2s" begin="touchstart; click" fill="freeze" /><rect x="0" y="0" width="360" height="44" fill="${softBg}" /><rect x="120" y="0" width="120" height="44" fill="${color}" /><text x="60" y="27" text-anchor="middle" fill="${color}" font-size="13" font-weight="600">${tabs[0]!.title}</text><text x="180" y="27" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="700">${tabs[1]!.title}</text><text x="300" y="27" text-anchor="middle" fill="${color}" font-size="13" font-weight="600">${tabs[2]!.title}</text><rect x="0" y="44" width="360" height="146" fill="#FFFFFF" />${renderPanelText(tabs[1]!.lines)}</g></g><g style="cursor: pointer;"><rect x="240" y="0" width="120" height="44" fill="transparent" /><text x="300" y="27" text-anchor="middle" fill="${color}" font-size="13" font-weight="600">${tabs[2]!.title}</text><g opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.2s" begin="touchstart; click" fill="freeze" /><rect x="0" y="0" width="360" height="44" fill="${softBg}" /><rect x="240" y="0" width="120" height="44" fill="${color}" /><text x="60" y="27" text-anchor="middle" fill="${color}" font-size="13" font-weight="600">${tabs[0]!.title}</text><text x="180" y="27" text-anchor="middle" fill="${color}" font-size="13" font-weight="600">${tabs[1]!.title}</text><text x="300" y="27" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="700">${tabs[2]!.title}</text><rect x="0" y="44" width="360" height="146" fill="#FFFFFF" />${renderPanelText(tabs[2]!.lines)}</g></g></svg></section>`;
    },
  },
];

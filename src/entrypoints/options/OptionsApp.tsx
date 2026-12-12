import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Globe,
  Package,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ExtensionMessage } from '../../editor-bridge/protocol';
import {
  loadStorageData,
  removeInstalledPack,
  toggleInstalledPack,
  upsertInstalledPack,
} from '../../storage';
import {
  createDefaultStorageData,
  type InstalledTemplatePack,
  type StorageData,
} from '../../storage/schema';
import { parseAndValidateTemplatePack } from '../../templates/packLoader';

export const OptionsApp: React.FC = () => {
  const [storage, setStorage] = useState<StorageData>(() => createDefaultStorageData());
  const [subUrl, setSubUrl] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    loadStorageData().then(setStorage);
  }, []);

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
  };

  const handleLocalPackUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const manifest = parseAndValidateTemplatePack(text);
      const now = Date.now();
      const pack: InstalledTemplatePack = {
        packId: manifest.packId,
        enabled: true,
        installedAt: now,
        updatedAt: now,
        manifest,
      };
      const next = await upsertInstalledPack(pack);
      setStorage(next);
      notify(
        'ok',
        `已安装模板包「${manifest.name}」v${manifest.version}（${manifest.styles.length} 款样式，${manifest.svgTemplates.length} 款 SVG）`,
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : '模板包导入失败');
    }
  };

  /**
   * MV3 compliant domain-scoped permission request:
   * Must call chrome.permissions.request() directly inside the synchronous click handler
   * on this independent options page.
   */
  const handleAddOrFetchSubscription = async (targetUrlRaw: string) => {
    const trimmed = targetUrlRaw.trim();
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      notify('err', '请输入合法的 HTTPS 订阅源地址（如 GitHub Raw 或 jsDelivr JSON 链接）。');
      return;
    }
    if (parsed.protocol !== 'https:') {
      notify('err', '出于安全要求，外部订阅源仅支持 HTTPS 协议。');
      return;
    }

    const originPattern = `${parsed.origin}/*`;

    // Request host permission synchronously within user gesture
    let granted = false;
    try {
      granted = await chrome.permissions.request({ origins: [originPattern] });
    } catch (err) {
      notify('err', `域名权限申请失败：${err instanceof Error ? err.message : String(err)}`);
      return;
    }

    if (!granted) {
      notify('err', `已取消对 ${parsed.origin} 的访问授权。`);
      return;
    }

    setBusy(true);
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'FETCH_PACK_URL',
        url: parsed.toString(),
      } satisfies ExtensionMessage)) as { ok: boolean; text?: string; error?: string };

      if (!response?.ok || !response.text) {
        notify('err', response?.error ?? '拉取远程模板包失败，已保留原有本地缓存。');
        return;
      }

      const manifest = parseAndValidateTemplatePack(response.text);
      const existing = storage.installedPacks.find((p) => p.packId === manifest.packId);
      const now = Date.now();
      const pack: InstalledTemplatePack = {
        packId: manifest.packId,
        enabled: existing?.enabled ?? true,
        sourceUrl: parsed.toString(),
        installedAt: existing?.installedAt ?? now,
        updatedAt: now,
        manifest,
      };
      const next = await upsertInstalledPack(pack);
      setStorage(next);
      setSubUrl('');
      notify(
        'ok',
        `已拉取并校验「${manifest.name}」v${manifest.version}（${manifest.styles.length} 样式 / ${manifest.svgTemplates.length} SVG）`,
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : '拉取或校验失败，已保留旧缓存');
    } finally {
      setBusy(false);
    }
  };

  const handleExportPack = (pack: InstalledTemplatePack) => {
    const json = JSON.stringify(pack.manifest, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pack.packId}-v${pack.manifest.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 space-y-6">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">公众号轻量排版助手 — 扩展设置</h1>
          <p className="mt-1 text-xs text-slate-500">
            管理社区声明式 JSON 模板包与外部 HTTPS 订阅源（所有模板均经 zod Schema 校验与 DOMPurify SMIL 安全清洗）
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          零脚本沙箱保护
        </span>
      </header>

      {/* Status Alert */}
      {statusMsg && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            statusMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Add Subscription URL (Domain-scoped MV3 permission) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Globe className="h-4 w-4 text-emerald-600" />
          <span>添加外部 HTTPS 社区模板包订阅源</span>
        </div>
        <p className="text-xs text-slate-500">
          支持 GitHub Raw、jsDelivr CDN 等静态 JSON 地址（单包 ≤ 512KB，10 秒超时，仅手动点击更新，绝不后台静默轮询）。首次添加新域名时将弹出浏览器最小化域名授权确认。
        </p>
        <div className="flex gap-2">
          <input
            type="url"
            value={subUrl}
            onChange={(e) => setSubUrl(e.target.value)}
            placeholder="https://raw.githubusercontent.com/.../template-pack.json"
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || !subUrl.trim()}
            onClick={() => void handleAddOrFetchSubscription(subUrl)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{busy ? '拉取中...' : '授权并拉取'}</span>
          </button>
        </div>
      </section>

      {/* Local JSON Pack Import */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Package className="h-4 w-4 text-emerald-600" />
            <span>已安装的社区模板包（{storage.installedPacks.length}）</span>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Upload className="h-3.5 w-3.5" />
            导入本地 .json 模板包
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleLocalPackUpload}
            className="hidden"
          />
        </div>

        {storage.installedPacks.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
            尚未安装任何社区模板包。可导入本地 JSON 文件或添加上方 HTTPS 订阅源。
          </div>
        ) : (
          <div className="space-y-2.5">
            {storage.installedPacks.map((pack) => (
              <div
                key={pack.packId}
                className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 p-3.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-800">
                      {pack.manifest.name}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                      v{pack.manifest.version}
                    </span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-700">
                      {pack.manifest.license}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    作者：{pack.manifest.author} · {pack.manifest.styles.length} 款样式 ·{' '}
                    {pack.manifest.svgTemplates.length} 款 SVG 交互
                  </div>
                  {pack.manifest.description && (
                    <div className="text-xs text-slate-600">{pack.manifest.description}</div>
                  )}
                  {pack.sourceUrl && (
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      订阅源：{pack.sourceUrl}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="inline-flex items-center gap-1 text-xs text-slate-600 cursor-pointer mr-1">
                    <input
                      type="checkbox"
                      checked={pack.enabled}
                      onChange={async (e) => {
                        const next = await toggleInstalledPack(pack.packId, e.target.checked);
                        setStorage(next);
                      }}
                      className="h-3.5 w-3.5 accent-emerald-600"
                    />
                    启用
                  </label>
                  {pack.sourceUrl && (
                    <button
                      type="button"
                      disabled={busy}
                      title="手动检查并拉取更新"
                      onClick={() => void handleAddOrFetchSubscription(pack.sourceUrl!)}
                      className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="导出该模板包 JSON"
                    onClick={() => handleExportPack(pack)}
                    className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="卸载该模板包"
                    onClick={async () => {
                      const next = await removeInstalledPack(pack.packId);
                      setStorage(next);
                      notify('ok', `已卸载模板包「${pack.manifest.name}」`);
                    }}
                    className="rounded border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

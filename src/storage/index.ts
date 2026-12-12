import {
  createDefaultStorageData,
  DEFAULT_FORMAT_PRESETS,
  SCHEMA_VERSION,
  StorageData,
  StorageDataSchema,
  UserSettings,
  FormatPreset,
  CustomStyleItem,
  InstalledTemplatePack,
} from './schema';

const STORAGE_KEY = 'wx_mp_light_formatter_data';
const MAX_TOTAL_PACK_BYTES = 4 * 1024 * 1024; // 4MB guard within 10MB chrome.storage.local quota

// In-memory fallback for unit tests / non-extension preview environments
let memoryStore: Record<string, unknown> = {};

function hasChromeStorage(): boolean {
  try {
    return (
      typeof chrome !== 'undefined' &&
      Boolean(chrome.runtime?.id) &&
      Boolean(chrome.storage?.local)
    );
  } catch {
    return false;
  }
}

async function readRaw(): Promise<unknown> {
  if (hasChromeStorage()) {
    try {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      return result[STORAGE_KEY];
    } catch {
      // Extension context may be invalidated after an in-place extension reload/update
      return memoryStore[STORAGE_KEY];
    }
  }
  return memoryStore[STORAGE_KEY];
}

async function writeRaw(data: StorageData): Promise<void> {
  memoryStore[STORAGE_KEY] = data;
  if (hasChromeStorage()) {
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: data });
    } catch {
      // Ignore invalidated context gracefully until the user refreshes the page
    }
  }
}

export async function loadStorageData(): Promise<StorageData> {
  const raw = await readRaw();
  if (!raw) {
    const initial = createDefaultStorageData();
    await writeRaw(initial);
    return initial;
  }

  const parsed = StorageDataSchema.safeParse(raw);
  if (!parsed.success) {
    const fallback = createDefaultStorageData();
    return fallback;
  }

  // Ensure built-in presets are always present if user list is empty
  if (parsed.data.formatPresets.length === 0) {
    parsed.data.formatPresets = DEFAULT_FORMAT_PRESETS.map((p) => ({
      ...p,
      rules: { ...p.rules },
    }));
  }

  return parsed.data;
}

export async function saveStorageData(data: StorageData): Promise<StorageData> {
  const validated = StorageDataSchema.parse(data);
  const packsBytes = new TextEncoder().encode(JSON.stringify(validated.installedPacks)).length;
  if (packsBytes > MAX_TOTAL_PACK_BYTES) {
    throw new Error('已安装模板包总容量超过 4MB 上限，请先卸载部分模板包。');
  }
  await writeRaw(validated);
  return validated;
}

export async function updateUserSettings(
  patch: Partial<UserSettings>,
): Promise<StorageData> {
  const current = await loadStorageData();
  return saveStorageData({
    ...current,
    userSettings: { ...current.userSettings, ...patch },
  });
}

export async function saveFormatPreset(preset: FormatPreset): Promise<StorageData> {
  const current = await loadStorageData();
  const idx = current.formatPresets.findIndex((p) => p.id === preset.id);
  const nextPresets = [...current.formatPresets];
  if (idx >= 0) {
    nextPresets[idx] = preset;
  } else {
    nextPresets.push(preset);
  }
  return saveStorageData({ ...current, formatPresets: nextPresets });
}

export async function deleteFormatPreset(presetId: string): Promise<StorageData> {
  const current = await loadStorageData();
  const nextPresets = current.formatPresets.filter((p) => p.id !== presetId);
  return saveStorageData({ ...current, formatPresets: nextPresets });
}

export async function toggleFavoriteTemplate(templateId: string): Promise<StorageData> {
  const current = await loadStorageData();
  const exists = current.favoriteTemplateIds.includes(templateId);
  const favoriteTemplateIds = exists
    ? current.favoriteTemplateIds.filter((id) => id !== templateId)
    : [...current.favoriteTemplateIds, templateId];
  return saveStorageData({ ...current, favoriteTemplateIds });
}

export async function addCustomTemplate(item: CustomStyleItem): Promise<StorageData> {
  const current = await loadStorageData();
  const customTemplates = [item, ...current.customTemplates.filter((t) => t.id !== item.id)];
  return saveStorageData({ ...current, customTemplates });
}

export async function deleteCustomTemplate(id: string): Promise<StorageData> {
  const current = await loadStorageData();
  return saveStorageData({
    ...current,
    customTemplates: current.customTemplates.filter((t) => t.id !== id),
  });
}

export async function upsertInstalledPack(
  pack: InstalledTemplatePack,
): Promise<StorageData> {
  const current = await loadStorageData();
  const idx = current.installedPacks.findIndex((p) => p.packId === pack.packId);
  const nextPacks = [...current.installedPacks];
  if (idx >= 0) {
    nextPacks[idx] = pack;
  } else {
    nextPacks.push(pack);
  }
  return saveStorageData({ ...current, installedPacks: nextPacks });
}

export async function toggleInstalledPack(
  packId: string,
  enabled: boolean,
): Promise<StorageData> {
  const current = await loadStorageData();
  const nextPacks = current.installedPacks.map((p) =>
    p.packId === packId ? { ...p, enabled } : p,
  );
  return saveStorageData({ ...current, installedPacks: nextPacks });
}

export async function removeInstalledPack(packId: string): Promise<StorageData> {
  const current = await loadStorageData();
  return saveStorageData({
    ...current,
    installedPacks: current.installedPacks.filter((p) => p.packId !== packId),
  });
}

export async function resetStorageData(): Promise<StorageData> {
  const fresh = createDefaultStorageData();
  await writeRaw(fresh);
  return fresh;
}

export async function exportConfigJson(): Promise<string> {
  const current = await loadStorageData();
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: current,
    },
    null,
    2,
  );
}

export async function importConfigJson(
  jsonText: string,
  mode: 'merge' | 'overwrite',
): Promise<StorageData> {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON 格式无效，请检查文件内容。');
  }

  // Support both wrapped export envelope `{ schemaVersion, data }` and raw StorageData
  const candidate =
    typeof raw === 'object' && raw !== null && 'data' in raw
      ? (raw as { data: unknown }).data
      : raw;

  const parsed = StorageDataSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new Error(`配置数据校验失败：${parsed.error.issues[0]?.message ?? '字段格式不正确'}`);
  }

  if (mode === 'overwrite') {
    return saveStorageData(parsed.data);
  }

  const current = await loadStorageData();
  const mergeById = <T extends { id: string }>(base: T[], incoming: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of base) map.set(item.id, item);
    for (const item of incoming) map.set(item.id, item);
    return Array.from(map.values());
  };

  const mergePacks = (
    base: InstalledTemplatePack[],
    incoming: InstalledTemplatePack[],
  ): InstalledTemplatePack[] => {
    const map = new Map<string, InstalledTemplatePack>();
    for (const p of base) map.set(p.packId, p);
    for (const p of incoming) map.set(p.packId, p);
    return Array.from(map.values());
  };

  const merged: StorageData = {
    schemaVersion: SCHEMA_VERSION,
    userSettings: { ...current.userSettings, ...parsed.data.userSettings },
    formatPresets: mergeById(current.formatPresets, parsed.data.formatPresets),
    favoriteTemplateIds: Array.from(
      new Set([...current.favoriteTemplateIds, ...parsed.data.favoriteTemplateIds]),
    ),
    customTemplates: mergeById(current.customTemplates, parsed.data.customTemplates),
    installedPacks: mergePacks(current.installedPacks, parsed.data.installedPacks),
  };

  return saveStorageData(merged);
}

export function __resetMemoryStoreForTests(): void {
  memoryStore = {};
}

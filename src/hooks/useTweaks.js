import { useState, useCallback, useEffect } from 'react';

const INITIAL_ITEM = {
  itemId: '',
  damage: '',
  attackSpeed: '',
  armor: '',
  toughness: '',
  knockbackResistance: '',
  maxDamage: '',
  maxStackSize: '',
  fireResistant: false,
};

const INITIAL_ENTITY = {
  entityId: '',
  mode: 'set',
  health: '',
  damage: '',
  speed: '',
  armor: '',
  knockbackResistance: '',
  followRange: '',
};

const INITIAL_SPAWN = {
  entityId: '',
  action: 'block',
  chance: 30,
  replaceWith: '',
  dimension: 'all',
  customDimension: '',
  minY: '',
  maxY: '',
  onlyBaby: false,
};

const INITIAL_LOOT_BUILDER = {
  editorMode: 'builder', // 'builder' | 'raw'
  targetType: 'entity',  // 'entity' | 'chest' | 'custom'
  targetId: 'minecraft:zombie',
  mode: 'add',           // 'add' | 'replace'
  drops: [{ itemId: 'minecraft:diamond', min: 1, max: 1, chance: 25 }],
  lootPath: 'data/minecraft/loot_tables/entities/zombie.json',
  patch: '{\n  "type": "minecraft:entity",\n  "pools": []\n}',
};

const EMPTY_ORPHAN_REPORT = {
  scannedFilesCount: 0,
  orphans: [],
  missingMods: [],
  managedOrphansCount: 0,
  manualOrphansCount: 0,
};

export function useTweaks(packInfo, _availableIds, showToast, modCatalog = null) {
  const [activeTweakTab, setActiveTweakTab] = useState('items');
  const [itemTweakData, setItemTweakData] = useState(INITIAL_ITEM);
  const [entityTweakData, setEntityTweakData] = useState(INITIAL_ENTITY);
  const [spawnCenter, setSpawnCenter] = useState(INITIAL_SPAWN);
  const [lootCenter, setLootCenter] = useState(INITIAL_LOOT_BUILDER);
  const [savedTweaks, setSavedTweaks] = useState({ items: {}, entities: {}, spawns: {}, loots: {} });
  const [orphanReport, setOrphanReport] = useState(EMPTY_ORPHAN_REPORT);
  const [isScanningOrphans, setIsScanningOrphans] = useState(false);
  const [isCleaningOrphans, setIsCleaningOrphans] = useState(false);

  const scanOrphanTweaks = useCallback(async (targetPath, catalogOverride = null, { notify = false } = {}) => {
    const p = targetPath || packInfo?.path;
    if (!p || !window.electronAPI?.tweaksDetectOrphans) return null;
    setIsScanningOrphans(true);
    try {
      const catalogToUse = catalogOverride || (modCatalog && modCatalog.all?.length > 0 ? modCatalog : null);
      const res = await window.electronAPI.tweaksDetectOrphans(p, catalogToUse);
      if (res?.success) {
        setOrphanReport(res);
        if (notify) {
          if (res.orphans.length > 0) {
            showToast(
              'Tweaks Huerfanos Detectados',
              `Se encontraron ${res.orphans.length} referencia(s) huerfana(s) en kubejs/.`,
              'warning'
            );
          } else {
            showToast('KubeJS Saludable', `Sin referencias huerfanas (${res.scannedFilesCount} archivos revisados).`, 'success');
          }
        }
        return res;
      }
    } catch {
      if (notify) showToast('Error', 'No se pudo analizar kubejs/.', 'error');
    } finally {
      setIsScanningOrphans(false);
    }
    return null;
  }, [packInfo, modCatalog, showToast]);

  const handleCleanManagedOrphans = useCallback(async () => {
    if (!packInfo?.path || !window.electronAPI?.tweaksCleanOrphans) return;
    setIsCleaningOrphans(true);
    try {
      const catalogToUse = modCatalog && modCatalog.all?.length > 0 ? modCatalog : null;
      const res = await window.electronAPI.tweaksCleanOrphans(packInfo.path, catalogToUse);
      if (res?.success) {
        if (res.state) setSavedTweaks(res.state);
        if (res.report) setOrphanReport(res.report);
        showToast('Limpieza Completada', res.message, res.removedCount > 0 ? 'success' : 'info');
      } else {
        showToast('Error', res?.message || 'No se pudieron limpiar los ajustes huerfanos.', 'error');
      }
    } catch {
      showToast('Error', 'Fallo inesperado al limpiar ajustes huerfanos.', 'error');
    } finally {
      setIsCleaningOrphans(false);
    }
  }, [packInfo, modCatalog, showToast]);

  const loadSavedTweaks = useCallback(async (targetPath) => {
    const p = targetPath || packInfo?.path;
    if (!p || !window.electronAPI?.tweaksList) return;
    const res = await window.electronAPI.tweaksList(p);
    if (res?.success && res.state) {
      setSavedTweaks(res.state);
    }
  }, [packInfo]);

  useEffect(() => {
    if (!packInfo?.path || !window.electronAPI?.tweaksList) return;
    let cancelled = false;
    window.electronAPI.tweaksList(packInfo.path).then(res => {
      if (!cancelled && res?.success && res.state) {
        setSavedTweaks(res.state);
      }
    });
    return () => { cancelled = true; };
  }, [packInfo?.path]);

  // Re-escanear tweaks huerfanos automaticamente al cargar pack o actualizar el catalogo de mods
  useEffect(() => {
    if (!packInfo?.path || !window.electronAPI?.tweaksDetectOrphans) return;
    let cancelled = false;
    const catalogToUse = modCatalog && modCatalog.all?.length > 0 ? modCatalog : null;
    window.electronAPI.tweaksDetectOrphans(packInfo.path, catalogToUse).then(res => {
      if (!cancelled && res?.success) {
        setOrphanReport(res);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [packInfo?.path, modCatalog]);

  const handleItemTweak = useCallback(async () => {
    if (!packInfo?.path) return showToast('Error', 'Carga un modpack primero.', 'error');
    if (!itemTweakData.itemId.includes(':')) return showToast('Error', 'El ID debe tener formato mod:item', 'error');
    const res = await window.electronAPI.injectItemTweak(itemTweakData, packInfo.path);
    showToast('Ajuste de Item', res.message, res.success ? 'success' : 'error');
    if (res.success) {
      if (res.state) setSavedTweaks(res.state);
      setItemTweakData(INITIAL_ITEM);
      scanOrphanTweaks(packInfo.path);
    }
  }, [itemTweakData, packInfo, showToast, scanOrphanTweaks]);

  const handleEditItemTweak = useCallback((entry) => {
    setItemTweakData({
      itemId: entry.itemId || '',
      damage: entry.damage ?? '',
      attackSpeed: entry.attackSpeed ?? '',
      armor: entry.armor ?? '',
      toughness: entry.toughness ?? '',
      knockbackResistance: entry.knockbackResistance ?? '',
      maxDamage: entry.maxDamage ?? '',
      maxStackSize: entry.maxStackSize ?? '',
      fireResistant: Boolean(entry.fireResistant),
    });
    setActiveTweakTab('items');
  }, []);

  const handleEntityTweak = useCallback(async () => {
    if (!packInfo?.path) return showToast('Error', 'Carga un modpack primero.', 'error');
    if (!entityTweakData.entityId.includes(':')) return showToast('Error', 'El ID debe tener formato mod:entidad', 'error');
    const res = await window.electronAPI.injectEntityTweak(entityTweakData, packInfo.path);
    showToast('Mutador Genetico', res.message, res.success ? 'success' : 'error');
    if (res.success) {
      if (res.state) setSavedTweaks(res.state);
      setEntityTweakData(INITIAL_ENTITY);
      scanOrphanTweaks(packInfo.path);
    }
  }, [entityTweakData, packInfo, showToast, scanOrphanTweaks]);

  const handleEditEntityTweak = useCallback((entry) => {
    setEntityTweakData({
      entityId: entry.entityId || '',
      mode: entry.mode || 'set',
      health: entry.health ?? '',
      damage: entry.damage ?? '',
      speed: entry.speed ?? '',
      armor: entry.armor ?? '',
      knockbackResistance: entry.knockbackResistance ?? '',
      followRange: entry.followRange ?? '',
    });
    setActiveTweakTab('entities');
  }, []);

  const handleSpawnControl = useCallback(async () => {
    if (!packInfo?.path) return showToast('Error', 'Carga un modpack primero.', 'error');
    if (!spawnCenter.entityId.includes(':')) return showToast('Error', 'El ID debe tener formato mod:entidad', 'error');
    const effectiveDimension = spawnCenter.dimension === 'custom'
      ? spawnCenter.customDimension.trim()
      : spawnCenter.dimension;
    const payload = {
      ...spawnCenter,
      dimension: effectiveDimension || 'all',
    };
    const res = await window.electronAPI.injectSpawnControl(payload, packInfo.path);
    if (!res || !res.success) {
      showToast('Error de Spawn', res?.message || 'No se pudo guardar la regla', 'error');
      return;
    }
    if (res.state) setSavedTweaks(res.state);
    showToast('Control de Spawns', res.message, 'success');
    setSpawnCenter(INITIAL_SPAWN);
    scanOrphanTweaks(packInfo.path);
  }, [spawnCenter, packInfo, showToast, scanOrphanTweaks]);

  const handleEditSpawnRule = useCallback((rule) => {
    const presetDims = ['all', 'minecraft:overworld', 'minecraft:the_nether', 'minecraft:the_end'];
    const dim = rule.dimension || 'all';
    const isPreset = presetDims.includes(dim);
    setSpawnCenter({
      entityId: rule.entityId || '',
      action: rule.action || 'block',
      chance: rule.chance ?? 30,
      replaceWith: rule.replaceWith || '',
      dimension: isPreset ? dim : 'custom',
      customDimension: isPreset ? '' : dim,
      minY: rule.minY ?? '',
      maxY: rule.maxY ?? '',
      onlyBaby: Boolean(rule.onlyBaby),
    });
    setActiveTweakTab('spawn');
  }, []);

  const handleLootPatch = useCallback(async () => {
    if (!packInfo?.path) return showToast('Error', 'Carga un modpack primero.', 'error');
    const gameVersion = packInfo?.gameVersion || '';

    if (lootCenter.editorMode === 'builder') {
      const payload = {
        targetType: lootCenter.targetType,
        targetId: lootCenter.targetId,
        mode: lootCenter.mode,
        drops: lootCenter.drops,
      };
      const res = await window.electronAPI.lootEditorApply(packInfo.path, payload, null, gameVersion);
      showToast('Editor de Loot', res?.message || 'Loot actualizado', res?.success ? 'success' : 'error');
      if (res?.success) {
        if (res.state) setSavedTweaks(res.state);
        scanOrphanTweaks(packInfo.path);
      }
      return;
    }

    try {
      const patchObj = JSON.parse(lootCenter.patch || '{}');
      const res = await window.electronAPI.lootEditorApply(packInfo.path, lootCenter.lootPath, patchObj, gameVersion);
      showToast('Editor de Loot', res?.message || 'Loot aplicado con exito', res?.success ? 'success' : 'error');
      if (res?.success) {
        if (res.state) setSavedTweaks(res.state);
        scanOrphanTweaks(packInfo.path);
      }
    } catch {
      showToast('Error de Formato', 'JSON invalido. Revisa la sintaxis.', 'error');
    }
  }, [lootCenter, packInfo, showToast, scanOrphanTweaks]);

  const handleDeleteTweak = useCallback(async (category, id) => {
    if (!packInfo?.path || !window.electronAPI?.tweaksDelete) return;
    const res = await window.electronAPI.tweaksDelete(packInfo.path, category, id);
    showToast('Ajuste Eliminado', res?.message || '', res?.success ? 'info' : 'error');
    if (res?.success) {
      if (res.state) setSavedTweaks(res.state);
      scanOrphanTweaks(packInfo.path);
    }
  }, [packInfo, showToast, scanOrphanTweaks]);

  return {
    activeTweakTab, setActiveTweakTab,
    itemTweakData, setItemTweakData, handleItemTweak, handleEditItemTweak,
    entityTweakData, setEntityTweakData, handleEntityTweak, handleEditEntityTweak,
    spawnCenter, setSpawnCenter, handleSpawnControl, handleEditSpawnRule,
    lootCenter, setLootCenter, handleLootPatch,
    savedTweaks, loadSavedTweaks, handleDeleteTweak,
    orphanReport: packInfo?.path ? orphanReport : EMPTY_ORPHAN_REPORT,
    isScanningOrphans, isCleaningOrphans,
    scanOrphanTweaks, handleCleanManagedOrphans,
  };
}

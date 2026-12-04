import { useState, useCallback, useEffect } from 'react';

const ALL_CATEGORIES = ['gpu_vram', 'cpu_maps', 'cpu_entities', 'engine_system', 'memory'];

export function useOptimization(packInfo, showToast) {
  const [optimizerStep, setOptimizerStep] = useState('idle');
  const [optimizerResults, setOptimizerResults] = useState([]);
  const [optimizerMessage, setOptimizerMessage] = useState('');
  const [hasBackup, setHasBackup] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState(ALL_CATEGORIES);
  const [selectedProfile, setSelectedProfile] = useState('default');
  const [includeClientOptions, setIncludeClientOptions] = useState(true);
  const [includeServerProperties, setIncludeServerProperties] = useState(false);
  const [hardwareTier, setHardwareTier] = useState(null);
  const [missingMods, setMissingMods] = useState([]);
  const [installedOptMods, setInstalledOptMods] = useState([]);
  const [isLoadingMissingMods, setIsLoadingMissingMods] = useState(false);
  const [installingModId, setInstallingModId] = useState(null);
  const [availableProfiles, setAvailableProfiles] = useState([
    { id: 'default', name: 'Estandar Equilibrado', description: 'Ajustes recomendados sin sacrificar calidad visual clave.' },
    { id: 'heavy-modpack', name: 'Modpack Pesado (+150 mods)', description: 'Prioriza FPS y reduccion agresiva de carga en CPU/VRAM.' },
    { id: 'server', name: 'Servidor / Multijugador', description: 'Enfocado en server.properties, entidades, TPS y red.' },
  ]);

  const toggleCategory = useCallback((catId) => {
    setSelectedCategories(prev =>
      prev.includes(catId) ? prev.filter(c => c !== catId) : [...prev, catId]
    );
  }, []);

  const refreshMissingMods = useCallback(async (overridePackInfo = null) => {
    const info = overridePackInfo || packInfo;
    if (!info?.path || !window.electronAPI?.optimizationMissingMods) return;
    setIsLoadingMissingMods(true);
    try {
      const res = await window.electronAPI.optimizationMissingMods(
        info.path,
        info.gameVersion || '1.20.1',
        info.loader || 'forge'
      );
      if (res?.success) {
        setMissingMods(res.missingMods || []);
        setInstalledOptMods(res.installedOptMods || []);
      }
    } catch {
      // Ignorar fallo silencioso de escaneo
    } finally {
      setIsLoadingMissingMods(false);
    }
  }, [packInfo]);

  const handleInstallOptimizationMod = useCallback(async (mod, { onPackRescanned, onFallbackStore } = {}) => {
    if (!packInfo?.path || !window.electronAPI?.optimizationInstallMod) {
      showToast('Error', 'Carga un modpack primero.', 'error');
      return;
    }
    setInstallingModId(mod.id);
    showToast('Instalando...', `Descargando ${mod.name} para ${packInfo.loader} ${packInfo.gameVersion}...`, 'loading');
    try {
      const res = await window.electronAPI.optimizationInstallMod({
        modrinthSlug: mod.modrinthSlug,
        name: mod.name,
        gameVersion: packInfo.gameVersion || '1.20.1',
        loader: packInfo.loader || 'forge',
        packPath: packInfo.path,
      });
      if (res?.success) {
        showToast('Mod Instalado', res.message || `${mod.name} instalado en mods/.`, 'success');
        if (window.electronAPI.scanMods) {
          const scanResult = await window.electronAPI.scanMods(packInfo.path);
          if (scanResult && onPackRescanned) onPackRescanned(scanResult);
        }
        await refreshMissingMods(packInfo);
      } else if (res?.notFound && onFallbackStore) {
        showToast('No encontrado en Modrinth', `${res.message} Abriendo Tienda para buscar alternativa...`, 'warning');
        onFallbackStore(mod.name);
      } else {
        showToast('Error al instalar', res?.message || `No se pudo instalar ${mod.name}.`, 'error');
      }
    } catch (err) {
      showToast('Error al instalar', err?.message || `Fallo inesperado instalando ${mod.name}.`, 'error');
    } finally {
      setInstallingModId(null);
    }
  }, [packInfo, showToast, refreshMissingMods]);

  const handleOptimizationStart = useCallback(async () => {
    if (!window.electronAPI) return;
    const packPath = packInfo?.path || localStorage.getItem('lastModpackPath');
    if (!packPath) {
      showToast('Error', 'Carga un modpack primero.', 'error');
      return;
    }
    if (selectedCategories.length === 0 && !includeClientOptions && !includeServerProperties && selectedProfile !== 'server') {
      showToast('Atencion', 'Selecciona al menos una categoria u opcion para optimizar.', 'warning');
      return;
    }
    setOptimizerStep('running');
    setOptimizerMessage('Analizando config/, defaultconfigs/, options.txt y server.properties...');
    try {
      const res = await window.electronAPI.optimizationStart(
        packPath,
        selectedCategories,
        selectedProfile,
        {
          includeClientOptions: selectedProfile !== 'server' && includeClientOptions,
          includeServerProperties: selectedProfile === 'server' || includeServerProperties,
        }
      );
      if (res?.success) {
        setOptimizerResults(res.results || []);
        setOptimizerMessage(res.message);
        if (res.hardwareTier) setHardwareTier(res.hardwareTier);
        setOptimizerStep('done');
        setHasBackup((res.results || []).length > 0);
        showToast('Optimizacion', res.message, (res.results || []).length > 0 ? 'success' : 'info');
      } else {
        setOptimizerMessage(res?.message || 'Error al optimizar.');
        setOptimizerStep('idle');
        showToast('Error de Optimizacion', res?.message || 'Error al optimizar.', 'error');
      }
    } catch (err) {
      setOptimizerMessage(err?.message || 'Error inesperado.');
      setOptimizerStep('idle');
      showToast('Error de Optimizacion', err?.message || 'Error inesperado.', 'error');
    }
  }, [packInfo, selectedCategories, selectedProfile, includeClientOptions, includeServerProperties, showToast]);

  const handleOptimizationRollback = useCallback(async () => {
    if (!window.electronAPI) return;
    const packPath = packInfo?.path || localStorage.getItem('lastModpackPath');
    try {
      const res = await window.electronAPI.optimizationRollback(packPath);
      if (res?.success) {
        setOptimizerStep('idle');
        setOptimizerResults([]);
        setHasBackup(false);
        showToast('Rollback', res.message, 'success');
      } else {
        showToast('Error', res?.message || 'No se pudo restaurar el respaldo.', 'error');
      }
    } catch (err) {
      showToast('Error', err?.message || 'Fallo al restaurar respaldo.', 'error');
    }
  }, [packInfo, showToast]);

  useEffect(() => {
    if (!window.electronAPI?.optimizationConfigsList) return;
    let cancelled = false;
    window.electronAPI.optimizationConfigsList().then(res => {
      if (!cancelled && res?.success && res.configs) {
        const list = Object.values(res.configs);
        if (list.length > 0) setAvailableProfiles(list);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!packInfo?.path || !window.electronAPI?.optimizationCheckStatus) return;
    let cancelled = false;
    window.electronAPI.optimizationCheckStatus(packInfo.path).then(res => {
      if (!cancelled) {
        if (res?.success && res.hasBackup) {
          setHasBackup(true);
          setOptimizerStep('done');
        } else {
          setHasBackup(false);
          setOptimizerStep('idle');
        }
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [packInfo?.path]);

  useEffect(() => {
    if (!packInfo?.path || !window.electronAPI?.optimizationMissingMods) return;
    let cancelled = false;
    window.electronAPI.optimizationMissingMods(
      packInfo.path,
      packInfo.gameVersion || '1.20.1',
      packInfo.loader || 'forge'
    ).then(res => {
      if (!cancelled && res?.success) {
        setMissingMods(res.missingMods || []);
        setInstalledOptMods(res.installedOptMods || []);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [packInfo?.path, packInfo?.gameVersion, packInfo?.loader]);

  return {
    optimizerStep, setOptimizerStep,
    optimizerResults, setOptimizerResults,
    optimizerMessage, setOptimizerMessage,
    hasBackup, setHasBackup,
    selectedCategories, toggleCategory,
    selectedProfile, setSelectedProfile, availableProfiles,
    includeClientOptions, setIncludeClientOptions,
    includeServerProperties, setIncludeServerProperties,
    hardwareTier,
    missingMods: packInfo?.path ? missingMods : [],
    installedOptMods: packInfo?.path ? installedOptMods : [],
    isLoadingMissingMods,
    installingModId,
    refreshMissingMods,
    handleInstallOptimizationMod,
    handleOptimizationStart, handleOptimizationRollback,
  };
}

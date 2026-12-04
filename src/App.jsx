import { useState, useEffect } from 'react';
import ReactFlow, { Background, Controls, MiniMap } from 'reactflow';
import 'reactflow/dist/style.css';
import {
  FolderOpen, Plus, Download, Activity, Settings2, Code2, Box,
  AlertTriangle, CheckCircle, RefreshCw, ShoppingCart, Gauge, Wrench,
  Sparkles, Loader2
} from 'lucide-react';
import ModNode from './components/nodes/ModNode';
import GroupNode from './components/nodes/GroupNode';
import ConfigEditor from './components/ConfigEditor';
import ScriptEditor from './components/ScriptEditor';
import TweaksPanel from './components/TweaksPanel';
import GlobalExplorerPanel from './components/GlobalExplorerPanel';
import StorePanel from './components/StorePanel';
import PerformancePanel from './components/PerformancePanel';
import DiagnosisModal from './components/DiagnosisModal';
import { useModpack } from './hooks/useModpack';
import { useModSearch } from './hooks/useModSearch';
import { useOnlineStore } from './hooks/useOnlineStore';
import { useTweaks } from './hooks/useTweaks';
import { usePerformance } from './hooks/usePerformance';
import { useDiagnosis } from './hooks/useDiagnosis';
import { useOptimization } from './hooks/useOptimization';
import { useToast } from './hooks/useToast';

const nodeTypes = { mod: ModNode, group: GroupNode };

const ShortcutRow = ({ keys, desc }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--space-2) 0', borderBottom: '1px solid var(--border-subtle)' }}>
    <span style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>{desc}</span>
    <kbd style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-sm)', padding: '2px 8px', fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{keys}</kbd>
  </div>
);

export default function App() {
  const { toast, showToast } = useToast();
  const modpack = useModpack(showToast);
  const modSearch = useModSearch(modpack.nodes, modpack.rfInstance);
  const onlineStore = useOnlineStore(modpack.packInfo, modpack.nodes, showToast);
  const tweaks = useTweaks(modpack.packInfo, modpack.availableIds, showToast, modpack.modCatalog);
  const performance = usePerformance(modpack.nodes);
  const diagnosis = useDiagnosis();
  const optimization = useOptimization(modpack.packInfo, showToast);

  const [activeTab, setActiveTab] = useState('mods');
  const [graphZoom, setGraphZoom] = useState(1);
  const [performanceSearch, setPerformanceSearch] = useState('');
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [ideTargetFile, setIdeTargetFile] = useState(null);

  const handleAskBotAboutMod = () => {
    showToast('Funcion deshabilitada', 'El analisis con IA no esta disponible en esta version.', 'info');
    modpack.setContextMenu(null);
  };

  const onNodeClick = async (_event, node) => {
    if (node.id.startsWith('cfg-') && window.electronAPI && modpack.packInfo) {
      const fileName = node.data.label.replace('Config: ', '').trim();
      const relativePath = `config/${fileName}`;
      if (!fileName.includes('.')) {
        const result = await window.electronAPI.listFolderContent(relativePath, modpack.packInfo.path);
        if (result?.success) modpack.setSidebarFiles({ title: fileName, path: relativePath, files: result.files, isJar: false });
        return;
      }
      const result = await window.electronAPI.readFullFile(relativePath, modpack.packInfo.path);
      if (result?.success) modpack.setEditingConfig({ name: fileName, path: relativePath, content: result.content });
      else showToast('Error de lectura', result?.message || 'No se pudo abrir la configuracion.', 'error');
    }
  };

  const handleOpenGlobalFile = async (fileName) => {
    if (!window.electronAPI || !modpack.packInfo) return;
    if (!fileName.includes('.')) {
      const extResult = await window.electronAPI.openExternalEditor(fileName, modpack.packInfo.path);
      if (!extResult?.success) showToast('Error al abrir', extResult?.message || 'No se pudo abrir la carpeta.', 'error');
      return;
    }
    const result = await window.electronAPI.readFullFile(fileName, modpack.packInfo.path);
    if (result?.success) modpack.setEditingConfig({ name: fileName, path: fileName, content: result.content });
    else showToast('Error de lectura', result?.message || 'No se pudo leer el archivo.', 'error');
  };

  const handleSaveConfig = async (newContent) => {
    if (!window.electronAPI || !modpack.packInfo || !modpack.editingConfig || typeof newContent !== 'string') return;
    const result = await window.electronAPI.writeFile(modpack.editingConfig.path, modpack.packInfo.path, newContent);
    if (result?.success) {
      modpack.setEditingConfig(null);
      showToast('Guardado', 'Configuracion guardada con exito.', 'success');
    } else {
      showToast('Error al guardar', result?.message || 'No se pudo escribir el archivo.', 'error');
    }
  };

  const handleOpenExternal = async () => {
    if (window.electronAPI && modpack.packInfo && modpack.editingConfig) {
      const res = await window.electronAPI.openExternalEditor(modpack.editingConfig.path, modpack.packInfo.path);
      if (res && !res.success) showToast('Editor externo', res.message, 'warning');
    }
  };

  const handleExportModpack = async () => {
    if (!window.electronAPI || !modpack.packInfo) return;
    showToast('Empaquetando...', 'Comprimiendo el modpack en un archivo ZIP.', 'loading');
    try {
      const result = await window.electronAPI.exportModpack(modpack.packInfo.path, modpack.packInfo.name);
      if (result?.success) {
        showToast('Modpack Exportado', `Guardado en: ${result.path}`, 'success');
      } else {
        showToast('Exportacion', result?.message || 'No se pudo exportar.', 'warning');
      }
    } catch (err) {
      showToast('Error al exportar', err?.message || 'Error inesperado.', 'error');
    }
  };

  const handleDiagnosePack = async () => {
    if (!window.electronAPI || !modpack.packInfo) return;
    const result = await diagnosis.handleDiagnosePack(modpack.packInfo.path);
    if (result?.success) {
      diagnosis.setDiagnosticReport(result.report);
      modpack.setNodes(nds => nds.map(node => {
        if (node.type === 'mod') {
          const hasError = Object.entries(result.report.fileStatusMap).some(([fileName, status]) =>
            status === 'error' && fileName.includes(node.data.label.toLowerCase().replace(/\s/g, '')));
          return hasError
            ? { ...node, style: { ...node.style, border: '3px solid #ff4d6a', boxShadow: '0 0 20px rgba(243, 139, 168, 0.8)' } }
            : { ...node, style: { ...node.style, border: '2px solid #00e67a', boxShadow: '0 0 10px rgba(166, 227, 161, 0.3)' } };
        }
        return node;
      }));
    } else {
      showToast('Error en Diagnostico', result?.message || 'No se pudo diagnosticar el pack.', 'error');
    }
  };

  const handleNodesDelete = async (deletedNodes) => {
    let anyDeleted = false;
    for (const node of deletedNodes) {
      let fileName = node.data?.id || node.data?.name || node.id;
      if (fileName.startsWith('mod-')) fileName = fileName.replace('mod-', '');
      if (!fileName.endsWith('.jar')) {
        showToast('Aviso', `Solo se pueden eliminar archivos .jar (${fileName}).`, 'warning');
        continue;
      }
      try {
        const result = await window.electronAPI.deleteFile(`mods/${fileName}`, modpack.packInfo.path);
        if (result?.success) {
          anyDeleted = true;
          showToast('Mod eliminado', `${fileName} eliminado del disco.`, 'info');
        } else {
          showToast('Error al eliminar', result?.message || 'No se pudo borrar el archivo.', 'error');
        }
      } catch (error) {
        showToast('Error', error?.message || 'Error de comunicacion al eliminar.', 'error');
      }
    }
    if (anyDeleted && modpack.packInfo?.path) {
      const updatedCatalog = await modpack.refreshModIds(modpack.packInfo.path);
      const orphanRes = await tweaks.scanOrphanTweaks(modpack.packInfo.path, updatedCatalog);
      if (orphanRes?.orphans?.length > 0) {
        showToast(
          'Tweaks Huerfanos en KubeJS',
          `Atencion: ${orphanRes.orphans.length} referencia(s) en kubejs/ apuntan a mods desinstalados.`,
          'warning'
        );
      }
    }
  };

  const onNodeDoubleClick = async (_event, node) => {
    if (node.type === 'mod' && window.electronAPI && modpack.packInfo) {
      const jarName = node.id.replace('mod-', '');
      const result = await window.electronAPI.exploreJarContents(jarName, modpack.packInfo.path);
      if (result?.success) {
        if (result.files.length === 0) showToast('Sin archivos', `El mod ${node.data.label} no expone archivos JSON.`, 'info');
        else modpack.setSidebarFiles({ title: node.data.label, jarName, files: result.files, isJar: true });
      } else {
        showToast('Error', result?.message || 'No se pudo explorar el mod.', 'error');
      }
    }
  };

  useEffect(() => {
    if (activeTab === 'store') {
      onlineStore.handleSearchOnline();
      onlineStore.fetchApiStatus();
    }
  }, [activeTab]);

  useEffect(() => { performance.setPackInfo(modpack.packInfo); }, [modpack.packInfo]);

  useEffect(() => {
    const handler = (e) => {
      if (e.ctrlKey && e.key === 'k') { e.preventDefault(); setShowShortcuts(v => !v); }
      if (showShortcuts) return;
      if (e.ctrlKey && e.key === 'o') { e.preventDefault(); modpack.handleScanFolder(); }
      if (e.ctrlKey && e.key === 'e') { e.preventDefault(); if (modpack.packInfo) handleExportModpack(); }
      if (e.key === 'Escape') { setShowShortcuts(false); modpack.setIsCreatingProject(false); onlineStore.setVersionSelectorModal(null); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [showShortcuts, modpack.packInfo]);

  const handleConfirmDownload = async (version) => {
    const scanResult = await onlineStore.handleConfirmDownload(version, onlineStore.setVersionSelectorModal, showToast);
    if (scanResult) modpack.processScanResult(scanResult);
  };

  const handleCalculateImpact = async () => {
    if (!window.electronAPI || !modpack.packInfo) return;
    const result = await performance.handleCalculateImpact(modpack.packInfo.path);
    if (result) {
      modpack.setNodes(nds => nds.map(node => {
        if (node.type === 'mod') {
          const fileName = node.id.replace('mod-', '');
          const newScore = result[fileName] !== undefined ? result[fileName] : 20;
          return { ...node, data: { ...node.data, impactScore: newScore } };
        }
        return node;
      }));
      showToast('Analisis Heuristico', 'Impacto calculado para todos los mods.', 'success');
    } else {
      showToast('Error', 'No se pudo calcular el impacto.', 'error');
    }
  };

  const handleDeleteMod = async (modId) => {
    if (!window.electronAPI || !modpack.packInfo) return;
    const fileName = modId.startsWith('mod-') ? modId.replace('mod-', '') : modId;
    if (!confirm(`Eliminar "${fileName}" del modpack?\n\nEsta accion borra el archivo .jar de la carpeta mods y no se puede deshacer.`)) return;
    try {
      const result = await window.electronAPI.deleteFile(`mods/${fileName}`, modpack.packInfo.path);
      if (result?.success) {
        modpack.setNodes(nds => nds.filter(node => node.id !== modId));
        showToast('Mod eliminado', `${fileName} fue borrado del modpack.`, 'success');
        const updatedCatalog = await modpack.refreshModIds(modpack.packInfo.path);
        const orphanRes = await tweaks.scanOrphanTweaks(modpack.packInfo.path, updatedCatalog);
        if (orphanRes?.orphans?.length > 0) {
          showToast(
            'Tweaks Huerfanos en KubeJS',
            `Atencion: ${orphanRes.orphans.length} referencia(s) en kubejs/ apuntan a mods desinstalados.`,
            'warning'
          );
        }
      } else {
        showToast('Error', `No se pudo borrar: ${result?.message}`, 'error');
      }
    } catch (err) {
      showToast('Error', `Fallo al borrar: ${err?.message}`, 'error');
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0d0f12', color: '#f8f9fa', fontFamily: 'sans-serif', overflow: 'hidden' }}>
      <style>{`
        @keyframes fadeSlideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes popIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes slideInRight { from { opacity: 0; transform: translateX(100px); } to { opacity: 1; transform: translateX(0); } }
        .animate-tab { animation: fadeSlideUp 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; }
        .animate-modal { animation: popIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards; }
      `}</style>

      {/* SIDEBAR + EDITOR DE CONFIGURACIONES */}
      {(modpack.sidebarFiles || modpack.editingConfig) && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 3000, background: '#0d0f12', display: 'flex' }}>
          {modpack.sidebarFiles && (
            <div className="animate-tab" style={{ width: '280px', background: '#1a1d24', borderRight: '1px solid #2a2e36', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
              <div style={{ padding: '15px', borderBottom: '1px solid #2a2e36', color: '#00e5ff', fontSize: '13px', fontWeight: 'bold', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>[DIR] {modpack.sidebarFiles.title.toUpperCase()}</span>
                <button onClick={() => { modpack.setSidebarFiles(null); modpack.setEditingConfig(null); }} style={{ background: 'transparent', border: 'none', color: '#ff4d6a', cursor: 'pointer', fontSize: '16px' }}>x</button>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
                {modpack.sidebarFiles.files.map((file, i) => {
                  const shortName = file.split('/').pop();
                  return (
                    <div key={i} onClick={async () => {
                      const res = modpack.sidebarFiles.isJar
                        ? await window.electronAPI.readJarFile(modpack.sidebarFiles.jarName, file, modpack.packInfo.path)
                        : await window.electronAPI.readFullFile(`${modpack.sidebarFiles.path}/${file}`, modpack.packInfo.path);
                      if (res?.success) {
                        modpack.setEditingConfig({
                          name: shortName,
                          path: modpack.sidebarFiles.isJar ? `INTERNO/${file}` : `${modpack.sidebarFiles.path}/${file}`,
                          content: res.content
                        });
                      } else {
                        showToast('Error de lectura', res?.message || 'No se pudo abrir el archivo.', 'error');
                      }
                    }} style={{
                      padding: '10px 8px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', color: '#f8f9fa',
                      background: modpack.editingConfig?.name === shortName ? '#2a2e36' : 'transparent',
                      borderLeft: modpack.editingConfig?.name === shortName ? '3px solid #00e5ff' : '3px solid transparent',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', transition: 'background 0.2s'
                    }}>
                      [FILE] {shortName}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="animate-tab" style={{ flex: 1, position: 'relative' }}>
            {modpack.editingConfig ? (
              <ConfigEditor
                key={modpack.editingConfig.path}
                fileName={modpack.editingConfig.name}
                initialContent={modpack.editingConfig.content}
                onClose={() => modpack.setEditingConfig(null)}
                onSave={handleSaveConfig}
                onOpenExternal={handleOpenExternal}
              />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#9ca3af', flexDirection: 'column', gap: '15px' }}>
                <span style={{ fontSize: '48px' }}>[FILE]</span>
                <p style={{ fontSize: '16px' }}>Selecciona un archivo del panel izquierdo para empezar a editar.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: NUEVO PROYECTO */}
      {modpack.isCreatingProject && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 2000, background: 'rgba(17, 17, 27, 0.9)', backdropFilter: 'blur(5px)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div className="animate-modal" style={{ background: '#1a1d24', border: '2px solid #00e67a', borderRadius: '12px', width: '450px', padding: '30px', boxShadow: '0 10px 40px rgba(0,0,0,0.8)' }}>
            <h2 style={{ color: '#00e67a', marginTop: 0 }}>Crear Entorno Virtual</h2>
            <p style={{ color: '#9ca3af', fontSize: '14px', marginBottom: '25px' }}>Configura los parametros base de tu nuevo Modpack.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div>
                <label style={{ color: '#f8f9fa', fontSize: '13px', fontWeight: 'bold' }}>Nombre del Proyecto</label>
                <input type="text" value={modpack.newProjectData.name} onChange={e => modpack.setNewProjectData({ ...modpack.newProjectData, name: e.target.value })} placeholder="Ej: Mi Aventura RPG" style={{ width: '100%', padding: '10px', marginTop: '5px', borderRadius: '6px', border: '1px solid #2a2e36', background: '#0d0f12', color: '#f8f9fa', outline: 'none' }} />
              </div>
              <div style={{ display: 'flex', gap: '15px' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ color: '#f8f9fa', fontSize: '13px', fontWeight: 'bold' }}>Version de Minecraft</label>
                  <select value={modpack.newProjectData.mcVersion} onChange={e => modpack.setNewProjectData({ ...modpack.newProjectData, mcVersion: e.target.value })} style={{ width: '100%', padding: '10px', marginTop: '5px', borderRadius: '6px', border: '1px solid #2a2e36', background: '#0d0f12', color: '#f8f9fa', outline: 'none', cursor: 'pointer' }}>
                    {modpack.availableGameVersions.length > 0 ? modpack.availableGameVersions.map(v => <option key={v.version} value={v.version}>{v.version}</option>) : <option value="1.20.1">Cargando versiones...</option>}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ color: '#f8f9fa', fontSize: '13px', fontWeight: 'bold' }}>Mod Loader</label>
                  <select value={modpack.newProjectData.loader} onChange={e => modpack.setNewProjectData({ ...modpack.newProjectData, loader: e.target.value })} style={{ width: '100%', padding: '10px', marginTop: '5px', borderRadius: '6px', border: '1px solid #2a2e36', background: '#0d0f12', color: '#f8f9fa', outline: 'none', cursor: 'pointer' }}>
                    <option value="Forge">Forge</option><option value="Fabric">Fabric</option><option value="NeoForge">NeoForge</option><option value="Quilt">Quilt</option>
                  </select>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '30px' }}>
              <button onClick={() => modpack.setIsCreatingProject(false)} style={{ background: '#2a2e36', color: '#f8f9fa', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer' }}>Cancelar</button>
              <button onClick={modpack.handleConfirmCreateProject} style={{ background: '#00e67a', color: '#0d0f12', border: 'none', padding: '10px 20px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>Elegir Carpeta y Crear</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REPORTE DE DIAGNOSTICO */}
      <DiagnosisModal report={diagnosis.diagnosticReport} onClose={() => diagnosis.setDiagnosticReport(null)} />

      {/* MENU CONTEXTUAL */}
      {modpack.contextMenu && (
        <div className="animate-modal" style={{
          position: 'absolute', top: modpack.contextMenu.y, left: modpack.contextMenu.x, zIndex: 100,
          background: 'linear-gradient(135deg, #1b1e2a 0%, #232037 100%)', border: '1px solid #7c88ff', borderRadius: '10px',
          boxShadow: '0 6px 18px rgba(0,0,0,.4)', padding: '6px', display: 'flex', flexDirection: 'column'
        }}>
          <button onClick={handleAskBotAboutMod} style={{
            background: 'transparent', color: '#f8f9fa', border: 'none',
            padding: '10px 15px', cursor: 'pointer', display: 'flex', gap: '10px', alignItems: 'center', fontSize: '14px', borderRadius: '4px'
          }}>
            <span>[IA]</span> Analizar Mod con IA
          </button>
        </div>
      )}

      {/* BARRA SUPERIOR */}
      <div className="topbar">
        <div className="topbar-primary">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <button onClick={modpack.handleScanFolder} className="btn btn-secondary" style={{ background: 'var(--accent-secondary)', color: 'var(--text-inverse)', fontWeight: 700 }}>
              <FolderOpen size={16} /> Cargar Modpack
            </button>
            <button onClick={modpack.handleOpenProjectWizard} className="btn btn-success">
              <Plus size={16} /> Nuevo Proyecto
            </button>
            <button onClick={() => setShowShortcuts(true)} className="btn btn-secondary" style={{ background: '#2a2e36', border: '1px solid #2a2e36', fontSize: '12px', padding: '6px 10px' }}>
              <span style={{ fontFamily: 'monospace' }}>Ctrl+K</span>
            </button>
          </div>
          {modpack.packInfo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-6)' }}>
              <div style={{ textAlign: 'center' }}>
                <div className="topbar-label">MODPACK</div>
                <div className="topbar-value">{modpack.packInfo.name}</div>
              </div>
              <div className="topbar-divider" />
              <div style={{ textAlign: 'center' }}>
                <div className="topbar-label">MC</div>
                <div className="topbar-value">{modpack.packInfo.gameVersion}</div>
              </div>
            </div>
          )}
          {modpack.packInfo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
              <button data-tooltip="Comprimir todo el modpack en un archivo ZIP" onClick={handleExportModpack} className="btn btn-warning">
                <Download size={15} /> Exportar
              </button>
              <button data-tooltip="Detecta versiones incompatibles, dependencias faltantes y conflictos" onClick={handleDiagnosePack} disabled={diagnosis.isDiagnosing} className="btn" style={{ background: diagnosis.isDiagnosing ? '#ffc42e' : '#00e5ff', color: '#0d0f12', boxShadow: '0 0 10px rgba(137, 220, 235, 0.4)', cursor: diagnosis.isDiagnosing ? 'wait' : 'pointer' }}>
                {diagnosis.isDiagnosing ? <><RefreshCw size={15} className="spin" /> Analizando...</> : <><Activity size={15} /> Diagnosticar</>}
              </button>
            </div>
          )}
        </div>
        <div className="topbar-secondary">
          {[
            { key: 'mods', label: 'Ecosistema', icon: Box, color: '#00e5ff', tip: 'Vista de grafo con todos los mods y sus conexiones' },
            { key: 'global', label: 'Config. Gral', icon: Settings2, color: '#00e5ff', tip: 'Archivos de configuracion generales del modpack' },
            { key: 'store', label: 'Tienda', icon: ShoppingCart, color: '#00e5ff', tip: 'Buscar y descargar mods desde CurseForge y Modrinth' },
            { key: 'tweaks', label: 'Tweaks', icon: Wrench, color: '#f5c2e7', tip: 'Balanceo de items, entidades, spawns, loot y optimizador' },
            { key: 'performance', label: 'Rendimiento', icon: Gauge, color: '#ff8c42', tip: 'Analisis de rendimiento y peso por mod' },
            { key: 'ide', label: 'Editor IDE', icon: Code2, color: '#00e67a', tip: 'Editor avanzado de scripts KubeJS y CraftTweaker' },
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button key={tab.key} data-tooltip={tab.tip} onClick={() => setActiveTab(tab.key)} style={{
                background: activeTab === tab.key ? '#2a2e36' : 'transparent',
                color: activeTab === tab.key ? tab.color : '#9ca3af',
                border: 'none', padding: '8px 16px', borderRadius: 'var(--radius-md)',
                cursor: 'pointer', fontWeight: 'bold', fontSize: '14px',
                display: 'flex', alignItems: 'center', gap: '6px',
                transition: 'all var(--duration-fast) var(--ease-out)', position: 'relative'
              }}>
                <Icon size={15} />
                {tab.label}
                {activeTab === tab.key && <div style={{ position: 'absolute', bottom: '-2px', left: '10%', width: '80%', height: '3px', background: tab.color, borderRadius: '2px' }} />}
              </button>
            );
          })}
        </div>
      </div>

      {/* CONTENEDOR PRINCIPAL */}
      <div id="main-scroll-area" className="main-scroll">
        {activeTab === 'mods' && (
          <div className="tab-content" style={{ position: 'relative', width: '100%', height: 'calc(100vh - 112px)' }}>
            <div style={{ position: 'absolute', top: 10, left: 10, zIndex: 50, display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 10px', borderRadius: 8, background: 'rgba(20,20,40,0.9)', border: '1px solid #2a2e36' }}>
              <button onClick={() => { if (modpack.rfInstance?.setViewport) { const newZoom = Math.min(3, graphZoom + 0.1); setGraphZoom(newZoom); modpack.rfInstance.setViewport({ x: 0, y: 0, zoom: newZoom }, 150); } }} title="Zoom in" style={{ width: 28, height: 28, borderRadius: 6, border: 'none', background: '#00e5ff', color: '#0d0f12', fontWeight: 'bold', cursor: 'pointer' }}>+</button>
              <button onClick={() => { if (modpack.rfInstance?.setViewport) { const newZoom = Math.max(0.2, graphZoom - 0.1); setGraphZoom(newZoom); modpack.rfInstance.setViewport({ x: 0, y: 0, zoom: newZoom }, 150); } }} title="Zoom out" style={{ width: 28, height: 28, borderRadius: 6, border: 'none', background: '#00e5ff', color: '#0d0f12', fontWeight: 'bold', cursor: 'pointer' }}>-</button>
              <button onClick={() => modpack.rfInstance?.fitView?.()} title="Ajustar Vista" style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#00e5ff', color: '#0d0f12', fontWeight: 'bold', cursor: 'pointer' }}>Fit</button>
              <span style={{ color: '#f8f9fa', fontSize: 12 }}>Zoom</span>
              <input type="range" min={0.2} max={2.5} step={0.05} value={graphZoom} onChange={(e) => { const v = parseFloat(e.target.value); setGraphZoom(v); if (modpack.rfInstance?.setViewport) modpack.rfInstance.setViewport({ x: 0, y: 0, zoom: v }, 0); }} style={{ width: 120 }} />
            </div>
            {modpack.nodes.length > 0 && (
              <div style={{ position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 10, width: '400px' }}>
                <input type="text" placeholder="Buscar... (Enter para focalizar)" value={modSearch.searchMods} onChange={(e) => modSearch.setSearchMods(e.target.value)} onKeyDown={modSearch.handleSearchKeyDown} style={{
                  width: '100%', padding: '12px 20px', borderRadius: '30px', border: '1px solid #00e5ff', background: 'rgba(26, 29, 36, 0.8)',
                  color: '#f8f9fa', outline: 'none', fontSize: '14px', boxShadow: '0 4px 15px rgba(0,0,0,0.5)', backdropFilter: 'blur(5px)'
                }} />
              </div>
            )}
            <ReactFlow
              nodes={modSearch.displayNodes}
              edges={modpack.edges}
              onNodesChange={modpack.onNodesChange}
              onInit={modpack.setRfInstance}
              onEdgesChange={modpack.onEdgesChange}
              nodeTypes={nodeTypes}
              fitView
              minZoom={0.2}
              maxZoom={2.5}
              onNodeContextMenu={modpack.onNodeContextMenu}
              onPaneClick={modpack.onPaneClick}
              onNodeClick={onNodeClick}
              onNodesDelete={handleNodesDelete}
              onNodeDoubleClick={onNodeDoubleClick}
            >
              <Background color="#2a2e36" variant="dots" gap={25} size={1} />
              <Controls />
              <MiniMap nodeColor="#00e5ff" maskColor="rgba(26, 29, 36, 0.7)" style={{ background: '#0d0f12' }} />
            </ReactFlow>
          </div>
        )}

        {activeTab === 'global' && (
          <GlobalExplorerPanel
            packName={modpack.packInfo?.name}
            rootFiles={modpack.rootFiles}
            searchTerm={modSearch.searchTerm}
            setSearchTerm={modSearch.setSearchTerm}
            onOpenFile={handleOpenGlobalFile}
          />
        )}

        {activeTab === 'store' && (
          <StorePanel
            packInfo={modpack.packInfo}
            onlineStore={onlineStore}
            onScanFolder={modpack.handleScanFolder}
            onConfirmDownload={handleConfirmDownload}
          />
        )}

        {activeTab === 'tweaks' && (
          <TweaksPanel
            packInfo={modpack.packInfo}
            modCatalog={modpack.modCatalog}
            tweaks={tweaks}
            optimization={optimization}
            onSearchKubeJSInStore={() => {
              if (onlineStore.applyQuickSearch) onlineStore.applyQuickSearch('KubeJS');
              else onlineStore.setOnlineSearchQuery('kubejs');
              setActiveTab('store');
            }}
            onSearchModInStore={(modQuery) => {
              if (onlineStore.applyQuickSearch) onlineStore.applyQuickSearch(modQuery);
              else onlineStore.setOnlineSearchQuery(modQuery);
              setActiveTab('store');
            }}
            onOpenIde={(relFile, line) => {
              if (typeof relFile === 'string' && relFile) {
                setIdeTargetFile({ path: relFile, line: line || null, ts: Date.now() });
              }
              setActiveTab('ide');
            }}
            onPackRescanned={(scanResult) => {
              if (scanResult) modpack.processScanResult(scanResult);
            }}
          />
        )}

        {activeTab === 'performance' && (
          <PerformancePanel
            packName={modpack.packInfo?.name}
            performance={performance}
            performanceSearch={performanceSearch}
            setPerformanceSearch={setPerformanceSearch}
            onCalculateImpact={handleCalculateImpact}
            onDeleteMod={handleDeleteMod}
          />
        )}

        {activeTab === 'ide' && (
          <div className="tab-content" style={{ width: '100%', height: 'calc(100vh - 112px)' }}>
            <ScriptEditor packPath={modpack.packInfo?.path} initialFile={ideTargetFile} />
          </div>
        )}
      </div>

      {/* ATAJOS DE TECLADO */}
      {showShortcuts && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(17, 17, 27, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', justifyContent: 'center', alignItems: 'center' }} onClick={() => setShowShortcuts(false)}>
          <div className="animate-modal" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-accent)', borderRadius: 'var(--radius-2xl)', width: '580px', maxHeight: '80vh', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.7)' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: 'var(--space-5) var(--space-6)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <div style={{ background: 'var(--accent-secondary)', color: 'var(--text-inverse)', width: '32px', height: '32px', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Sparkles size={18} />
                </div>
                <h2 style={{ margin: 0, fontSize: 'var(--text-xl)', color: 'var(--text-primary)' }}>Atajos de Teclado</h2>
              </div>
              <button onClick={() => setShowShortcuts(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '20px' }}>x</button>
            </div>
            <div style={{ padding: 'var(--space-5) var(--space-6)', overflowY: 'auto', maxHeight: 'calc(80vh - 70px)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
              <div>
                <h4 style={{ color: 'var(--accent-secondary)', margin: '0 0 var(--space-3) 0', fontSize: 'var(--text-sm)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>General</h4>
                <ShortcutRow keys="Ctrl+K" desc="Mostrar/Ocultar ayuda de atajos" />
                <ShortcutRow keys="Ctrl+O" desc="Abrir carpeta de modpack" />
                <ShortcutRow keys="Ctrl+E" desc="Exportar modpack a ZIP" />
                <ShortcutRow keys="Esc" desc="Cerrar modal / Cancelar" />
              </div>
              <div>
                <h4 style={{ color: 'var(--accent-secondary)', margin: '0 0 var(--space-3) 0', fontSize: 'var(--text-sm)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Grafo y Tienda</h4>
                <ShortcutRow keys="Scroll" desc="Zoom in/out en el grafo" />
                <ShortcutRow keys="Doble Click" desc="Explorar contenido del mod" />
                <ShortcutRow keys="Enter" desc="Buscar en la tienda o focalizar" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOAST UNIFICADO */}
      {toast && toast.show && (
        <div style={{
          position: 'fixed', bottom: '30px', right: '30px', zIndex: 9999,
          background: toast.type === 'success' ? 'linear-gradient(135deg, #00e67a 0%, #40a02b 100%)' :
            toast.type === 'loading' || toast.type === 'info' ? 'linear-gradient(135deg, #00e5ff 0%, #1e66f5 100%)' :
            toast.type === 'warning' ? 'linear-gradient(135deg, #ffc42e 0%, #ff8c42 100%)' :
            'linear-gradient(135deg, #ff4d6a 0%, #d20f39 100%)',
          color: '#0d0f12', padding: '16px 22px', borderRadius: '14px',
          boxShadow: '0 10px 40px rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', gap: '14px',
          maxWidth: '440px', animation: 'slideInRight 0.4s ease-out'
        }}>
          <span className="toast-icon">
            {toast.type === 'success' ? <CheckCircle size={26} /> :
             toast.type === 'loading' ? <Loader2 size={26} className="spin" /> :
             <AlertTriangle size={26} />}
          </span>
          <div>
            <div className="toast-title">{toast.title}</div>
            <div className="toast-message">{toast.message}</div>
          </div>
        </div>
      )}
    </div>
  );
}

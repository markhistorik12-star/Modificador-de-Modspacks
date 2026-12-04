import { memo } from 'react';
import { FolderOpen, Download, Search, X, ChevronRight, RefreshCw, Sparkles, Box } from 'lucide-react';

const formatCompactNumber = (num) => {
  const n = Number(num) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
};

const formatRelativeDate = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString();
};

const StorePanel = memo(function StorePanel({
  packInfo,
  onlineStore,
  onScanFolder,
  onConfirmDownload,
}) {
  return (
    <>
      {/* MODAL: SELECTOR DE VERSIONES */}
      {onlineStore.versionSelectorModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(10, 12, 16, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', justifyContent: 'center', alignItems: 'center' }} onClick={() => onlineStore.setVersionSelectorModal(null)}>
          <div className="animate-modal" style={{ background: '#1a1d24', border: '2px solid #00e5ff', borderRadius: '14px', width: '600px', maxHeight: '78vh', display: 'flex', flexDirection: 'column', boxShadow: '0 18px 50px rgba(0,0,0,0.7)', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '18px 22px', borderBottom: '1px solid #2a2e36', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#12141c' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h3 style={{ margin: 0, color: '#00e5ff', fontSize: '18px' }}>Instalar: {onlineStore.versionSelectorModal.title}</h3>
                  <span style={{
                    fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px',
                    background: onlineStore.versionSelectorModal.source === 'curseforge' ? '#ff8c42' : '#00e67a',
                    color: '#0d0f12'
                  }}>
                    {onlineStore.versionSelectorModal.source.toUpperCase()}
                  </span>
                </div>
                <p style={{ margin: '4px 0 0 0', color: '#9ca3af', fontSize: '12px' }}>
                  Compatible con <b>{packInfo?.loader} {packInfo?.gameVersion}</b> ({onlineStore.versionSelectorModal.versions.length} archivos disponibles)
                </p>
              </div>
              {onlineStore.versionSelectorModal.mod?.sources?.length > 1 && (
                <button
                  onClick={() => {
                    const nextSource = onlineStore.versionSelectorModal.source === 'curseforge' ? 'modrinth' : 'curseforge';
                    const mod = onlineStore.versionSelectorModal.mod;
                    onlineStore.setVersionSelectorModal(null);
                    onlineStore.handleSelectModVersions(mod.project_id, mod.title, nextSource, mod);
                  }}
                  style={{ background: '#2a2e36', border: '1px solid #00e5ff', color: '#00e5ff', borderRadius: '6px', padding: '6px 10px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', marginLeft: 'auto', marginRight: '12px' }}
                >
                  Cambiar a {onlineStore.versionSelectorModal.source === 'curseforge' ? 'Modrinth' : 'CurseForge'}
                </button>
              )}
              <button onClick={() => onlineStore.setVersionSelectorModal(null)} style={{ background: 'transparent', border: 'none', color: '#ff4d6a', fontSize: '20px', cursor: 'pointer' }}>x</button>
            </div>
            <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {onlineStore.versionSelectorModal.versions.map((v, idx) => {
                const relType = (v.release_type || 'release').toLowerCase();
                const relBadgeColor = relType === 'release' ? '#00e67a' : (relType === 'beta' ? '#ffc42e' : '#ff4d6a');
                const sizeMB = v.file_size ? `${(v.file_size / (1024 * 1024)).toFixed(2)} MB` : null;
                return (
                  <div key={v.id} style={{ background: '#0d0f12', border: idx === 0 ? '1px solid rgba(0, 229, 255, 0.45)' : '1px solid #2a2e36', padding: '14px 16px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ color: '#f8f9fa', fontWeight: 'bold', fontSize: '14px', wordBreak: 'break-all' }}>{v.name}</span>
                        <span style={{ fontSize: '10px', fontWeight: 'bold', padding: '1px 6px', borderRadius: '4px', background: `${relBadgeColor}22`, color: relBadgeColor, border: `1px solid ${relBadgeColor}55` }}>
                          {relType.toUpperCase()}
                        </span>
                        {idx === 0 && <span style={{ fontSize: '10px', fontWeight: 'bold', padding: '1px 6px', borderRadius: '4px', background: 'rgba(0, 229, 255, 0.15)', color: '#00e5ff' }}>RECOMENDADA</span>}
                      </div>
                      <div style={{ color: '#9ca3af', fontSize: '12px', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <span>Fecha: {v.date}</span>
                        {sizeMB && <span>Tamano: {sizeMB}</span>}
                        {v.fileName && <span style={{ fontFamily: 'monospace', color: '#7a7f99' }}>{v.fileName}</span>}
                      </div>
                      {v.dependencies?.length > 0 && (
                        <div style={{ color: '#ffc42e', fontSize: '12px', marginTop: '6px' }}>
                          [!] Requiere {v.dependencies.length} dependencia(s) obligatoria(s){v.source === 'modrinth' ? ' (instalacion automatica disponible)' : ''}.
                        </div>
                      )}
                    </div>
                    <button onClick={() => onConfirmDownload(v)} style={{ background: '#00e5ff', color: '#0d0f12', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', flexShrink: 0 }}>
                      Descargar
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DETALLES DE MOD */}
      {onlineStore.showDetails && onlineStore.selectedMod && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(10, 12, 16, 0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 900 }} onClick={() => onlineStore.setShowDetails(false)}>
          <div className="animate-modal" style={{ width: '780px', maxHeight: '85vh', overflowY: 'auto', background: '#1a1d24', border: '2px solid #00e5ff', borderRadius: '14px', padding: '24px', boxShadow: '0 24px 70px rgba(0,0,0,0.75)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #2a2e36', paddingBottom: '16px', gap: '16px' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <div style={{ width: '76px', height: '76px', borderRadius: '12px', background: '#0d0f12', border: '1px solid #2a2e36', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {onlineStore.selectedMod.icon_url ? (
                    <img src={onlineStore.selectedMod.icon_url} alt={onlineStore.selectedMod.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <Box size={32} color="#00e5ff" />
                  )}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0, color: '#f8f9fa', fontSize: '22px' }}>{onlineStore.selectedMod.title}</h2>
                    {(onlineStore.selectedMod.sources || [onlineStore.selectedMod.source || 'modrinth']).map(src => (
                      <span key={src} style={{
                        fontSize: '10px', fontWeight: 800, padding: '3px 8px', borderRadius: '4px',
                        background: src === 'curseforge' ? '#ff8c42' : '#00e67a', color: '#0d0f12'
                      }}>
                        {src.toUpperCase()}
                      </span>
                    ))}
                    {onlineStore.isModInstalled(onlineStore.selectedMod) && (
                      <span style={{ fontSize: '10px', fontWeight: 800, padding: '3px 8px', borderRadius: '4px', background: 'rgba(0, 230, 122, 0.18)', color: '#00e67a', border: '1px solid #00e67a' }}>
                        INSTALADO EN TU PACK
                      </span>
                    )}
                  </div>
                  <div style={{ color: '#9ca3af', fontSize: '13px', marginTop: '4px', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                    <span>Por <b style={{ color: '#f8f9fa' }}>{onlineStore.selectedMod.author || 'Desconocido'}</b></span>
                    <span>Descargas: <b style={{ color: '#00e5ff' }}>{(onlineStore.selectedMod.downloads || 0).toLocaleString()}</b></span>
                    {onlineStore.selectedMod.updated_at && <span>Actualizado: {formatRelativeDate(onlineStore.selectedMod.updated_at)}</span>}
                  </div>
                </div>
              </div>
              <button onClick={() => onlineStore.setShowDetails(false)} style={{ background: '#2a2e36', border: 'none', color: '#f8f9fa', borderRadius: '8px', padding: '8px 14px', cursor: 'pointer', fontWeight: 'bold' }}>Cerrar</button>
            </div>

            <div style={{ marginTop: '18px' }}>
              <h4 style={{ margin: '0 0 8px 0', color: '#00e5ff', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Resumen del Mod</h4>
              <p style={{ color: '#f0f2f7', fontSize: '14px', lineHeight: 1.6, background: '#0d0f12', padding: '14px 16px', borderRadius: '10px', border: '1px solid #2a2e36', margin: 0 }}>
                {onlineStore.selectedMod.description || 'Sin descripcion disponible.'}
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', marginTop: '16px' }}>
              {onlineStore.selectedMod.loaders?.length > 0 && (
                <div style={{ background: '#0d0f12', padding: '10px 14px', borderRadius: '8px', border: '1px solid #2a2e36' }}>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>MODLOADERS</div>
                  <div style={{ fontSize: '13px', color: '#f8f9fa', fontWeight: 'bold', marginTop: '2px', textTransform: 'capitalize' }}>{onlineStore.selectedMod.loaders.join(', ')}</div>
                </div>
              )}
              {onlineStore.selectedMod.categories?.length > 0 && (
                <div style={{ background: '#0d0f12', padding: '10px 14px', borderRadius: '8px', border: '1px solid #2a2e36' }}>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>CATEGORIAS</div>
                  <div style={{ fontSize: '13px', color: '#f8f9fa', fontWeight: 'bold', marginTop: '2px', textTransform: 'capitalize' }}>{onlineStore.selectedMod.categories.slice(0, 4).join(' / ')}</div>
                </div>
              )}
              {(onlineStore.selectedMod.client_side || onlineStore.selectedMod.server_side) && (
                <div style={{ background: '#0d0f12', padding: '10px 14px', borderRadius: '8px', border: '1px solid #2a2e36' }}>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>ENTORNO</div>
                  <div style={{ fontSize: '13px', color: '#f8f9fa', fontWeight: 'bold', marginTop: '2px' }}>
                    Cliente: {onlineStore.selectedMod.client_side || '?'} | Servidor: {onlineStore.selectedMod.server_side || '?'}
                  </div>
                </div>
              )}
              {onlineStore.selectedMod.license && (
                <div style={{ background: '#0d0f12', padding: '10px 14px', borderRadius: '8px', border: '1px solid #2a2e36' }}>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>LICENCIA</div>
                  <div style={{ fontSize: '13px', color: '#f8f9fa', fontWeight: 'bold', marginTop: '2px' }}>{onlineStore.selectedMod.license}</div>
                </div>
              )}
            </div>

            {onlineStore.selectedMod.gallery?.length > 0 && (
              <div style={{ marginTop: '18px' }}>
                <h4 style={{ margin: '0 0 10px 0', color: '#00e5ff', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Galeria / Capturas</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '10px' }}>
                  {onlineStore.selectedMod.gallery.map((imgUrl, idx) => (
                    <img key={idx} src={imgUrl} alt={`Captura ${idx + 1}`} style={{ width: '100%', height: '100px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #2a2e36', background: '#0d0f12' }} />
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginTop: '22px', paddingTop: '16px', borderTop: '1px solid #2a2e36', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                Elige desde que plataforma descargar para <b>{packInfo?.loader} {packInfo?.gameVersion}</b>:
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {(onlineStore.selectedMod.sources?.includes('modrinth') || onlineStore.selectedMod.source === 'modrinth') && (
                  <button
                    onClick={() => {
                      const mod = onlineStore.selectedMod;
                      onlineStore.setShowDetails(false);
                      onlineStore.handleSelectModVersions(mod.modrinth_id || mod.project_id, mod.title, 'modrinth', mod);
                    }}
                    style={{ background: '#00e67a', color: '#0d0f12', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Ver versiones en Modrinth
                  </button>
                )}
                {(onlineStore.selectedMod.sources?.includes('curseforge') || onlineStore.selectedMod.source === 'curseforge') && (
                  <button
                    onClick={() => {
                      const mod = onlineStore.selectedMod;
                      onlineStore.setShowDetails(false);
                      onlineStore.handleSelectModVersions(mod.curseforge_id || mod.project_id, mod.title, 'curseforge', mod);
                    }}
                    style={{ background: '#ff8c42', color: '#0d0f12', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Ver versiones en CurseForge
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO PRINCIPAL DE LA TIENDA */}
      <div className="tab-content" style={{ padding: 'var(--space-8) var(--space-10)', paddingBottom: '100px', maxWidth: '1240px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 'var(--space-5)', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ color: '#00e5ff', margin: 0, fontSize: '26px' }}>Tienda Unificada de Mods</h2>
              {packInfo && (
                <span style={{ background: 'rgba(0, 229, 255, 0.12)', border: '1px solid rgba(0, 229, 255, 0.35)', color: '#00e5ff', padding: '3px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 700 }}>
                  {packInfo.loader} {packInfo.gameVersion}
                </span>
              )}
            </div>
            <p style={{ color: 'var(--text-secondary)', margin: '6px 0 0 0', fontSize: '14px' }}>
              Explora, compara e instala mods desde <b>Modrinth</b> y <b>CurseForge</b> en un solo lugar.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
            {packInfo && (
              <button
                onClick={() => onlineStore.setShowRecommendations(v => !v)}
                className="btn btn-secondary"
                style={{
                  background: onlineStore.showRecommendations ? 'rgba(0, 229, 255, 0.14)' : 'var(--bg-surface)',
                  borderColor: onlineStore.showRecommendations ? '#00e5ff' : 'var(--border-default)',
                  color: onlineStore.showRecommendations ? '#00e5ff' : 'var(--text-secondary)',
                  padding: '7px 12px',
                  fontSize: '12px'
                }}
              >
                <Sparkles size={14} /> {onlineStore.showRecommendations ? 'Ocultar Recomendaciones' : `Recomendados (${onlineStore.smartRecommendations.length})`}
              </button>
            )}
            {onlineStore.apiStatus && (
              <div className="api-status">
                <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>APIs:</span>
                <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}>
                    <span className="api-status-dot" style={{ background: onlineStore.apiStatusDisplay.modrinth.color }}></span>
                    <span style={{ color: onlineStore.apiStatusDisplay.modrinth.color }}>{onlineStore.apiStatusDisplay.modrinth.label}</span>
                  </span>
                  <span style={{ color: 'var(--border-default)' }}>|</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}>
                    <span className="api-status-dot" style={{ background: onlineStore.apiStatusDisplay.curseforge.color }}></span>
                    <span style={{ color: onlineStore.apiStatusDisplay.curseforge.color }}>{onlineStore.apiStatusDisplay.curseforge.label}</span>
                  </span>
                  <button onClick={onlineStore.refreshApiStatus} style={{ background: 'transparent', border: '1px solid var(--accent-secondary)', color: 'var(--accent-secondary)', padding: '2px 6px', borderRadius: 'var(--radius-xs)', cursor: 'pointer', fontSize: '10px', marginLeft: 'var(--space-1)' }} title="Revisar estado">Actualizar</button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RECOMENDACIONES */}
        {packInfo && onlineStore.showRecommendations && onlineStore.smartRecommendations.length > 0 && (
          <div className="store-recommendations-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: 'rgba(0, 229, 255, 0.15)', color: '#00e5ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, color: '#f8f9fa', fontSize: '16px' }}>Recomendaciones Inteligentes para {packInfo.name}</h3>
                  <p style={{ margin: '2px 0 0 0', color: '#9ca3af', fontSize: '12px' }}>
                    Basadas en los mods que aun no tienes instalados en tu ecosistema ({packInfo.loader} {packInfo.gameVersion}).
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'performance', label: 'FPS y RAM' },
                  { id: 'qol', label: 'Utilidad / QoL' },
                  { id: 'synergy', label: 'Sinergias y Tweaks' },
                  { id: 'content', label: 'Contenido' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => onlineStore.setActiveRecTab(tab.id)}
                    style={{
                      padding: '5px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                      border: onlineStore.activeRecTab === tab.id ? '1px solid #00e5ff' : '1px solid #2a2e36',
                      background: onlineStore.activeRecTab === tab.id ? '#00e5ff' : '#0d0f12',
                      color: onlineStore.activeRecTab === tab.id ? '#0d0f12' : '#9ca3af'
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rec-cards-grid">
              {onlineStore.smartRecommendations
                .filter(r => onlineStore.activeRecTab === 'all' || r.group === onlineStore.activeRecTab)
                .slice(0, 8)
                .map(rec => {
                  const groupColor = rec.group === 'performance' ? '#00e67a' : (rec.group === 'qol' ? '#00e5ff' : (rec.group === 'synergy' ? '#b897f7' : '#ff8c42'));
                  return (
                    <div key={rec.id} className="rec-card">
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                          <span style={{ color: '#f8f9fa', fontWeight: 700, fontSize: '14px' }}>{rec.title}</span>
                          <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '4px', background: `${groupColor}1f`, color: groupColor, border: `1px solid ${groupColor}44`, whiteSpace: 'nowrap' }}>
                            {rec.badge}
                          </span>
                        </div>
                        <p style={{ margin: 0, color: '#9ca3af', fontSize: '12px', lineHeight: 1.4 }}>{rec.reason}</p>
                      </div>
                      <button
                        onClick={() => onlineStore.applyQuickSearch(rec.query, '')}
                        style={{
                          marginTop: '8px', width: '100%', padding: '7px 10px', borderRadius: '6px',
                          border: `1px solid ${groupColor}`, background: 'transparent', color: groupColor,
                          fontWeight: 700, fontSize: '12px', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                        }}
                      >
                        <Search size={13} /> Buscar e Instalar
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* BUSCADOR Y FILTROS */}
        <div style={{ background: 'var(--bg-surface)', padding: 'var(--space-5)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-subtle)', marginBottom: 'var(--space-6)' }}>
          <div style={{ display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-4)', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '240px', position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={18} style={{ position: 'absolute', left: '14px', color: '#7a7f99', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Buscar mod por nombre, autor o etiqueta (ej: Create, Sodium, JEI, Ice and Fire)..."
                value={onlineStore.onlineSearchQuery}
                onChange={(e) => onlineStore.setOnlineSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && onlineStore.handleSearchOnline()}
                style={{
                  width: '100%', padding: '12px 38px 12px 42px', borderRadius: 'var(--radius-lg)',
                  border: '1px solid #3a3a64', background: '#0d0f12', color: '#f8f9fa',
                  outline: 'none', fontSize: 'var(--text-md)'
                }}
              />
              {onlineStore.onlineSearchQuery && (
                <button
                  onClick={() => onlineStore.clearSearch()}
                  title="Limpiar busqueda"
                  style={{ position: 'absolute', right: '10px', background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <select
                title="Modloader para filtrar"
                value={onlineStore.storeLoader}
                onChange={(e) => onlineStore.setStoreLoader(e.target.value)}
                style={{ background: '#0d0f12', color: '#00e5ff', border: '1px solid #3a3a64', padding: '10px 12px', borderRadius: 'var(--radius-lg)', outline: 'none', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                <option value="forge">Forge</option>
                <option value="fabric">Fabric</option>
                <option value="neoforge">NeoForge</option>
                <option value="quilt">Quilt</option>
              </select>

              <select
                title="Version de Minecraft para filtrar"
                value={onlineStore.storeGameVersion}
                onChange={(e) => onlineStore.setStoreGameVersion(e.target.value)}
                style={{ background: '#0d0f12', color: '#f8f9fa', border: '1px solid #3a3a64', padding: '10px 12px', borderRadius: 'var(--radius-lg)', outline: 'none', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
              >
                {Array.from(new Set([
                  onlineStore.storeGameVersion,
                  packInfo?.gameVersion,
                  '1.21.4', '1.21.1', '1.21', '1.20.4', '1.20.2', '1.20.1', '1.19.4', '1.19.2', '1.18.2', '1.16.5', '1.12.2'
                ].filter(Boolean))).map(ver => (
                  <option key={ver} value={ver}>MC {ver}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => onlineStore.handleSearchOnline()}
              disabled={onlineStore.isSearchingOnline}
              className="btn btn-primary"
              style={{ padding: '0 22px', fontWeight: 700, cursor: onlineStore.isSearchingOnline ? 'wait' : 'pointer' }}
            >
              {onlineStore.isSearchingOnline ? <><RefreshCw size={15} className="spin" /> Buscando...</> : <><Search size={15} /> Buscar</>}
            </button>
          </div>

          <div className="category-filters">
            {[
              { id: '', label: 'Todos' },
              { id: 'optimization', label: 'Optimizacion / FPS' },
              { id: 'technology', label: 'Tecnologia' },
              { id: 'magic', label: 'Magia' },
              { id: 'adventure', label: 'Aventura y RPG' },
              { id: 'worldgen', label: 'Generacion de Mundo' },
              { id: 'decoration', label: 'Decoracion' },
              { id: 'storage', label: 'Almacenamiento' },
              { id: 'utility', label: 'Utilidad' },
              { id: 'library', label: 'Librerias / API' },
              { id: 'mobs', label: 'Criaturas / Mobs' },
              { id: 'equipment', label: 'Armas y Armaduras' },
              { id: 'food', label: 'Comida y Cultivos' }
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => onlineStore.setModCategory(cat.id)}
                className={`category-chip ${onlineStore.modCategory === cat.id ? 'active' : ''}`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="store-toolbar">
            <div className="source-filter-group">
              <span style={{ color: 'var(--text-muted)', fontSize: '12px', marginRight: '4px' }}>Plataforma:</span>
              <button onClick={() => onlineStore.setSourceFilter('all')} className={`source-pill ${onlineStore.sourceFilter === 'all' ? 'active-all' : ''}`}>
                Todas ({onlineStore.liveSourceCounts.all})
              </button>
              <button onClick={() => onlineStore.setSourceFilter('modrinth')} className={`source-pill ${onlineStore.sourceFilter === 'modrinth' ? 'active-modrinth' : ''}`}>
                Modrinth ({onlineStore.liveSourceCounts.modrinth})
              </button>
              <button onClick={() => onlineStore.setSourceFilter('curseforge')} className={`source-pill ${onlineStore.sourceFilter === 'curseforge' ? 'active-curseforge' : ''}`}>
                CurseForge ({onlineStore.liveSourceCounts.curseforge})
              </button>
              {onlineStore.liveSourceCounts.both > 0 && (
                <button onClick={() => onlineStore.setSourceFilter('both')} className={`source-pill ${onlineStore.sourceFilter === 'both' ? 'active-both' : ''}`}>
                  En Ambas ({onlineStore.liveSourceCounts.both})
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '12px', cursor: 'pointer', userSelect: 'none' }}>
                <input
                  type="checkbox"
                  checked={onlineStore.hideInstalled}
                  onChange={(e) => onlineStore.setHideInstalled(e.target.checked)}
                  style={{ accentColor: '#00e5ff', cursor: 'pointer' }}
                />
                Ocultar ya instalados
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Ordenar:</span>
                <select
                  value={onlineStore.sortBy}
                  onChange={(e) => onlineStore.setSortBy(e.target.value)}
                  style={{ background: '#0d0f12', color: 'var(--text-primary)', border: '1px solid var(--border-default)', padding: '6px 10px', borderRadius: 'var(--radius-md)', outline: 'none', fontSize: '12px', cursor: 'pointer' }}
                >
                  <option value="downloads">Mas Descargados</option>
                  <option value="relevance">Relevancia</option>
                  <option value="popularity">Popularidad / Favoritos</option>
                  <option value="updated">Recien Actualizados</option>
                </select>
              </div>

              <div style={{ display: 'flex', background: '#0d0f12', borderRadius: '8px', border: '1px solid var(--border-default)', overflow: 'hidden' }}>
                <button
                  onClick={() => onlineStore.setViewMode('grid')}
                  style={{ padding: '6px 10px', border: 'none', background: onlineStore.viewMode === 'grid' ? '#00e5ff' : 'transparent', color: onlineStore.viewMode === 'grid' ? '#0d0f12' : '#9ca3af', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cuadricula
                </button>
                <button
                  onClick={() => onlineStore.setViewMode('list')}
                  style={{ padding: '6px 10px', border: 'none', background: onlineStore.viewMode === 'list' ? '#00e5ff' : 'transparent', color: onlineStore.viewMode === 'list' ? '#0d0f12' : '#9ca3af', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Lista
                </button>
              </div>
            </div>
          </div>
        </div>

        {!packInfo && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '12px 16px', marginBottom: '16px', background: 'rgba(0, 229, 255, 0.08)', border: '1px solid rgba(0, 229, 255, 0.3)', borderRadius: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', color: '#f8f9fa' }}>
              Estas explorando la tienda en modo libre (<b>{onlineStore.storeLoader.toUpperCase()} {onlineStore.storeGameVersion}</b>). Para instalar mods directamente en una carpeta, carga tu modpack.
            </span>
            <button onClick={onScanFolder} className="btn btn-primary" style={{ padding: '6px 14px', fontSize: '12px' }}>
              <FolderOpen size={14} /> Cargar Modpack
            </button>
          </div>
        )}

        {onlineStore.searchError && (
          <div style={{ padding: '10px 16px', marginBottom: '16px', background: 'rgba(255, 196, 46, 0.1)', borderLeft: '4px solid #ffc42e', borderRadius: '6px', color: '#ffc42e', fontSize: '12px' }}>
            {onlineStore.searchError}
          </div>
        )}

        {onlineStore.isSearchingOnline ? (
          <div className={onlineStore.viewMode === 'grid' ? 'store-grid' : 'store-list'}>
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xl)', padding: 'var(--space-4)', display: 'flex', gap: 'var(--space-4)', alignItems: 'center' }}>
                <div className="skeleton skeleton-avatar" style={{ width: '64px', height: '64px' }}></div>
                <div style={{ flex: 1 }}>
                  <div className="skeleton skeleton-title"></div>
                  <div className="skeleton skeleton-text" style={{ width: '90%' }}></div>
                  <div className="skeleton skeleton-text" style={{ width: '50%' }}></div>
                </div>
              </div>
            ))}
          </div>
        ) : onlineStore.filteredResults.length === 0 && onlineStore.hasSearched ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 'var(--space-10)', background: 'var(--bg-surface)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '32px', marginBottom: 'var(--space-3)', color: '#ffc42e' }}>[SIN COINCIDENCIAS]</div>
            <p style={{ fontSize: 'var(--text-lg)', color: '#f8f9fa', margin: '0 0 8px 0' }}>
              No se encontraron mods para &quot;{onlineStore.onlineSearchQuery || 'esta categoria'}&quot; en {onlineStore.storeLoader.toUpperCase()} {onlineStore.storeGameVersion}.
            </p>
            <p style={{ fontSize: 'var(--text-sm)', margin: '0 0 16px 0' }}>
              Prueba cambiando la version de Minecraft o el Modloader en los selectores de arriba, o restablece los filtros.
            </p>
            <button onClick={onlineStore.clearSearch} className="btn btn-secondary" style={{ borderColor: '#00e5ff', color: '#00e5ff' }}>
              Restablecer Busqueda y Filtros
            </button>
          </div>
        ) : (
          <div className={onlineStore.viewMode === 'grid' ? 'store-grid' : 'store-list'}>
            {onlineStore.filteredResults.slice(0, onlineStore.visibleOnlineCount).map((mod) => {
              const modSources = mod.sources || [mod.source || 'modrinth'];
              const hasModrinth = modSources.includes('modrinth');
              const hasCurseforge = modSources.includes('curseforge');
              const isDownloading = Boolean(
                onlineStore.downloadingMods[mod.project_id] ||
                (mod.modrinth_id && onlineStore.downloadingMods[mod.modrinth_id]) ||
                (mod.curseforge_id && onlineStore.downloadingMods[mod.curseforge_id])
              );
              const preferredSource = onlineStore.sourceFilter === 'curseforge' && hasCurseforge
                ? 'curseforge'
                : (onlineStore.sourceFilter === 'modrinth' && hasModrinth ? 'modrinth' : mod.source);

              return (
                <div
                  key={`${mod.source}_${mod.project_id}`}
                  className={`mod-card-v2 ${mod.installed ? 'is-installed' : ''}`}
                  onClick={() => { onlineStore.setSelectedMod(mod); onlineStore.setShowDetails(true); }}
                >
                  <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                    <div style={{ width: '64px', height: '64px', borderRadius: '12px', background: '#0d0f12', border: '1px solid #2a2e36', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {mod.icon_url ? (
                        <img src={mod.icon_url} alt={mod.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <Box size={28} color="#00e5ff" />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#f8f9fa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                          {mod.title}
                        </h3>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexShrink: 0 }}>
                          {hasModrinth && <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: '#00e67a', color: '#0d0f12' }}>MODRINTH</span>}
                          {hasCurseforge && <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: '#ff8c42', color: '#0d0f12' }}>CURSEFORGE</span>}
                          {mod.installed && <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: 'rgba(0, 230, 122, 0.16)', color: '#00e67a', border: '1px solid #00e67a' }}>INSTALADO</span>}
                        </div>
                      </div>
                      <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '6px' }}>
                        por <b style={{ color: '#d0d4e8' }}>{mod.author}</b>
                      </div>
                      <p className="mod-card-desc-clamp">{mod.description || 'Sin descripcion disponible.'}</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', paddingTop: '10px', borderTop: '1px solid rgba(42, 46, 66, 0.6)', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, flex: 1 }}>
                      {mod.categories?.length > 0 && (
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          {mod.categories.slice(0, 3).map((cat, idx) => (
                            <span key={idx} style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '4px', background: '#0d0f12', color: '#b8bcd4', border: '1px solid #2a2e36', textTransform: 'capitalize' }}>
                              {cat}
                            </span>
                          ))}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: '#7a7f99', flexWrap: 'wrap' }}>
                        <span style={{ color: '#00e5ff', fontWeight: 600 }}>
                          <Download size={11} style={{ verticalAlign: 'middle', marginRight: '3px' }} />
                          {formatCompactNumber(mod.downloads)} descargas
                        </span>
                        {mod.updated_at && <span>Act: {formatRelativeDate(mod.updated_at)}</span>}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                      {hasModrinth && hasCurseforge ? (
                        <>
                          <button
                            title="Elegir version desde Modrinth"
                            onClick={() => onlineStore.handleSelectModVersions(mod.modrinth_id || mod.project_id, mod.title, 'modrinth', mod)}
                            disabled={isDownloading}
                            style={{ background: '#00e67a', color: '#0d0f12', border: 'none', padding: '7px 11px', borderRadius: '6px', fontWeight: 700, fontSize: '11px', cursor: isDownloading ? 'wait' : 'pointer' }}
                          >
                            {isDownloading ? '...' : 'MR'}
                          </button>
                          <button
                            title="Elegir version desde CurseForge"
                            onClick={() => onlineStore.handleSelectModVersions(mod.curseforge_id || mod.project_id, mod.title, 'curseforge', mod)}
                            disabled={isDownloading}
                            style={{ background: '#ff8c42', color: '#0d0f12', border: 'none', padding: '7px 11px', borderRadius: '6px', fontWeight: 700, fontSize: '11px', cursor: isDownloading ? 'wait' : 'pointer' }}
                          >
                            {isDownloading ? '...' : 'CF'}
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => onlineStore.handleSelectModVersions(mod.project_id, mod.title, preferredSource, mod)}
                          disabled={isDownloading}
                          className={mod.installed ? 'btn btn-secondary' : 'btn btn-success'}
                          style={{
                            minWidth: '105px', padding: '8px 14px', fontSize: '12px',
                            borderColor: mod.installed ? '#00e67a' : undefined,
                            color: mod.installed ? '#00e67a' : undefined,
                            cursor: isDownloading ? 'wait' : 'pointer'
                          }}
                        >
                          {isDownloading ? 'Cargando...' : (mod.installed ? 'Reinstalar' : 'Instalar')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!onlineStore.isSearchingOnline && onlineStore.visibleOnlineCount < onlineStore.filteredResults.length && (
          <div style={{ textAlign: 'center', marginTop: 'var(--space-6)' }}>
            <button
              onClick={() => onlineStore.setVisibleOnlineCount(v => Math.min(v + 24, onlineStore.filteredResults.length))}
              className="btn btn-primary"
              style={{ padding: '10px 24px' }}
            >
              <ChevronRight size={15} /> Cargar mas mods ({onlineStore.filteredResults.length - onlineStore.visibleOnlineCount} restantes)
            </button>
          </div>
        )}
      </div>
    </>
  );
});

export default StorePanel;

import { memo } from 'react';
import { Download, RefreshCw, Search, CheckCircle, Sparkles } from 'lucide-react';

const CATEGORY_LABELS = [
  { id: 'gpu_vram', label: 'GPU / VRAM', desc: 'Sodium, Embeddium, ImmediatelyFast, Oculus, Iris (niebla, iluminacion, shaders)' },
  { id: 'cpu_maps', label: 'CPU / Minimapas', desc: 'Xaero Minimap, World Map y JourneyMap (frecuencia y cuevas)' },
  { id: 'cpu_entities', label: 'CPU / Entidades', desc: 'EntityCulling, Alexs Mobs, Ice and Fire, PhysicsMod' },
  { id: 'engine_system', label: 'Motor / Chunks / Red', desc: 'Lithium, Noisium, C2ME, BetterFPSDist, ParticleCulling, Connectivity, Forge Client' },
  { id: 'memory', label: 'Memoria RAM', desc: 'ModernFix (modernfix-mixins.properties), FerriteCore y SmoothBoot' },
];

const cardStyle = {
  background: '#1a1d24',
  padding: '22px',
  borderRadius: '12px',
  border: '1px solid #2a2e36',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
};

const fieldInputStyle = (color = '#f8f9fa') => ({
  width: '100%',
  padding: '10px 12px',
  marginTop: '6px',
  borderRadius: '8px',
  border: '1px solid #2a2e36',
  background: '#0d0f12',
  color,
  outline: 'none',
  boxSizing: 'border-box',
});

const SOURCE_BADGES = {
  config: { label: 'config/', color: '#00e5ff' },
  defaultconfigs: { label: 'defaultconfigs/', color: '#b897f7' },
  client: { label: 'Cliente', color: '#00e67a' },
  server: { label: 'Servidor', color: '#ffc42e' },
  root: { label: 'Raiz', color: '#ff8c42' },
};

const OptimizerPanel = memo(function OptimizerPanel({
  packInfo,
  optimization,
  onSearchModInStore,
  onPackRescanned,
}) {
  const isServerProfile = optimization.selectedProfile === 'server';

  return (
    <div style={{ maxWidth: '820px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h2 style={{ color: '#ff4d6a', marginTop: 0 }}>Optimizador Inteligente de Configuraciones</h2>
        <p style={{ color: '#9ca3af', marginBottom: 0, fontSize: '14px' }}>
          Ajusta de forma segura archivos <code style={{ color: '#f8f9fa' }}>.toml</code> (con secciones), <code style={{ color: '#f8f9fa' }}>.json</code>, <code style={{ color: '#f8f9fa' }}>.properties</code>, <code style={{ color: '#00e67a' }}>options.txt</code> y <code style={{ color: '#ffc42e' }}>server.properties</code> dentro de <code style={{ color: '#00e5ff' }}>config/</code> y <code style={{ color: '#b897f7' }}>defaultconfigs/</code>, creando respaldo automatico para revertir en un clic.
        </p>
      </div>

      {optimization.optimizerStep === 'idle' && (
        <div style={cardStyle}>
          <div>
            <label style={{ color: '#f8f9fa', fontSize: '13px', fontWeight: 'bold' }}>Perfil de Optimizacion</label>
            <select
              value={optimization.selectedProfile}
              onChange={e => optimization.setSelectedProfile(e.target.value)}
              style={fieldInputStyle('#00e5ff')}
            >
              {optimization.availableProfiles.map(p => (
                <option key={p.id} value={p.id}>{p.name} - {p.description}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ color: '#f8f9fa', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '8px' }}>Categorias a Aplicar</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {CATEGORY_LABELS.map(cat => {
                const checked = optimization.selectedCategories.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    style={{
                      display: 'flex', alignItems: 'flex-start', gap: '10px',
                      padding: '12px', borderRadius: '8px', cursor: 'pointer',
                      background: '#0d0f12',
                      border: checked ? '1px solid #ff4d6a' : '1px solid #2a2e36',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => optimization.toggleCategory(cat.id)}
                      style={{ marginTop: '3px' }}
                    />
                    <div>
                      <div style={{ color: '#f8f9fa', fontWeight: 'bold', fontSize: '13px' }}>{cat.label}</div>
                      <div style={{ color: '#9ca3af', fontSize: '11px', marginTop: '2px' }}>{cat.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', borderRadius: '8px', background: '#0d0f12', border: '1px solid #2a2e36' }}>
            <div style={{ color: '#f8f9fa', fontSize: '12px', fontWeight: 'bold' }}>Archivos de Minecraft y Respaldo</div>
            {!isServerProfile && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#d0d4e8', fontSize: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={optimization.includeClientOptions}
                  onChange={e => optimization.setIncludeClientOptions(e.target.checked)}
                />
                Ajustar <code style={{ color: '#00e67a' }}>options.txt</code> del cliente (renderizado, simulacion, sombras, mipmaps y FPS segun tu hardware)
              </label>
            )}
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#d0d4e8', fontSize: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isServerProfile || optimization.includeServerProperties}
                disabled={isServerProfile}
                onChange={e => optimization.setIncludeServerProperties(e.target.checked)}
              />
              Ajustar <code style={{ color: '#ffc42e' }}>server.properties</code> (view-distance, simulation-distance, network-compression-threshold)
            </label>
            <div style={{ color: '#7a7f99', fontSize: '11px' }}>
              Si un archivo no existe todavia en <code>config/</code>, se buscara automaticamente en <code>defaultconfigs/</code>.
            </div>
          </div>

          <button
            onClick={optimization.handleOptimizationStart}
            style={{
              background: '#ff4d6a', color: '#0d0f12', border: 'none',
              padding: '14px', borderRadius: '8px', fontWeight: 'bold',
              fontSize: '15px', cursor: 'pointer',
            }}
          >
            Optimizar Configuraciones Seleccionadas
          </button>
        </div>
      )}

      {optimization.optimizerStep === 'running' && (
        <div style={{ ...cardStyle, textAlign: 'center', padding: '40px' }}>
          <h3 style={{ color: '#f8f9fa', margin: 0 }}>Optimizando...</h3>
          <p style={{ color: '#9ca3af', margin: 0 }}>{optimization.optimizerMessage}</p>
        </div>
      )}

      {optimization.optimizerStep === 'done' && optimization.hasBackup && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ ...cardStyle, border: '1px solid #00e67a' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h3 style={{ color: '#00e67a', margin: 0 }}>Optimizacion Activa</h3>
              {optimization.hardwareTier && (
                <span style={{ fontSize: '11px', fontWeight: 'bold', padding: '3px 9px', borderRadius: '12px', background: 'rgba(0, 229, 255, 0.14)', color: '#00e5ff', border: '1px solid rgba(0, 229, 255, 0.4)' }}>
                  Tier Hardware: {optimization.hardwareTier.toUpperCase()}
                </span>
              )}
            </div>
            <p style={{ color: '#9ca3af', margin: 0 }}>{optimization.optimizerMessage || 'Hay un respaldo activo de configuraciones optimizadas.'}</p>
          </div>
          {optimization.optimizerResults.length > 0 && (
            <div style={cardStyle}>
              <h4 style={{ color: '#f8f9fa', margin: 0 }}>Archivos Ajustados ({optimization.optimizerResults.length})</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {optimization.optimizerResults.map((r, i) => {
                  const badge = SOURCE_BADGES[r.source] || SOURCE_BADGES.config;
                  return (
                    <div key={i} style={{ padding: '10px 14px', borderRadius: '8px', background: '#0d0f12', borderLeft: '4px solid #00e67a', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <span style={{ color: '#00e67a', fontWeight: 'bold', fontSize: '12px' }}>[OK]</span>
                      <span style={{ color: '#f8f9fa', fontFamily: 'var(--font-mono)', fontSize: '13px' }}>{r.file}</span>
                      <span style={{ marginLeft: 'auto', fontSize: '10px', fontWeight: 'bold', padding: '2px 7px', borderRadius: '4px', background: `${badge.color}1f`, color: badge.color, border: `1px solid ${badge.color}44` }}>
                        {badge.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <button
            onClick={optimization.handleOptimizationRollback}
            style={{
              background: '#ffc42e', color: '#0d0f12', border: 'none',
              padding: '14px', borderRadius: '8px', fontWeight: 'bold',
              fontSize: '14px', cursor: 'pointer',
            }}
          >
            Restaurar Respaldo Original (Rollback)
          </button>
        </div>
      )}

      {optimization.optimizerStep === 'done' && !optimization.hasBackup && (
        <div style={{ ...cardStyle, border: '1px solid #ffc42e', textAlign: 'center' }}>
          <h3 style={{ color: '#ffc42e', margin: 0 }}>Sin archivos coincidentes para modificar</h3>
          <p style={{ color: '#9ca3af', margin: 0 }}>
            Ningun archivo actual de <code style={{ color: '#f8f9fa' }}>config/</code>, <code style={{ color: '#f8f9fa' }}>defaultconfigs/</code>, <code style={{ color: '#f8f9fa' }}>options.txt</code> ni <code style={{ color: '#f8f9fa' }}>server.properties</code> requirio cambios.
          </p>
          <button
            onClick={() => { optimization.setOptimizerStep('idle'); optimization.setOptimizerResults([]); }}
            style={{ background: '#262b33', color: '#f8f9fa', border: '1px solid #2a2e36', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', alignSelf: 'center' }}
          >
            Volver a Opciones
          </button>
        </div>
      )}

      {/* RECOMENDACION DE MODS DE OPTIMIZACION FALTANTES (1 CLIC) */}
      {packInfo && (
        <div style={{ ...cardStyle, border: '1px solid rgba(0, 229, 255, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: 'rgba(0, 229, 255, 0.14)', color: '#00e5ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={18} />
              </div>
              <div>
                <h3 style={{ margin: 0, color: '#f8f9fa', fontSize: '16px' }}>
                  Mods de Optimizacion Esenciales ({packInfo.loader} {packInfo.gameVersion})
                </h3>
                <p style={{ margin: '2px 0 0 0', color: '#9ca3af', fontSize: '12px' }}>
                  Detecta mods clave que faltan en <code style={{ color: '#00e67a' }}>mods/</code> e instalalos en un clic desde Modrinth.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {optimization.installedOptMods.length > 0 && (
                <span style={{ fontSize: '11px', fontWeight: 'bold', padding: '4px 10px', borderRadius: '12px', background: 'rgba(0, 230, 122, 0.14)', color: '#00e67a', border: '1px solid rgba(0, 230, 122, 0.4)' }}>
                  {optimization.installedOptMods.length} instalados
                </span>
              )}
              <button
                onClick={() => optimization.refreshMissingMods()}
                disabled={optimization.isLoadingMissingMods}
                title="Re-escanear mods de optimizacion"
                style={{
                  background: '#262b33', color: '#00e5ff', border: '1px solid #2a2e36',
                  padding: '6px 10px', borderRadius: '6px', cursor: 'pointer',
                  fontSize: '11px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '5px',
                }}
              >
                <RefreshCw size={12} className={optimization.isLoadingMissingMods ? 'spin' : ''} />
                Actualizar
              </button>
            </div>
          </div>

          {optimization.missingMods.length === 0 ? (
            <div style={{ padding: '16px', borderRadius: '8px', background: 'rgba(0, 230, 122, 0.08)', border: '1px solid rgba(0, 230, 122, 0.35)', color: '#00e67a', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CheckCircle size={18} />
              <span>Tu modpack ya cuenta con los mods de optimizacion esenciales para {packInfo.loader}.</span>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '10px' }}>
              {optimization.missingMods.map(mod => {
                const isInstalling = optimization.installingModId === mod.id;
                return (
                  <div
                    key={mod.id}
                    style={{
                      background: '#0d0f12',
                      border: '1px solid #2a2e36',
                      borderRadius: '10px',
                      padding: '12px 14px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                        <span style={{ color: '#f8f9fa', fontWeight: 'bold', fontSize: '14px' }}>{mod.name}</span>
                        <span style={{ fontSize: '10px', fontWeight: 'bold', padding: '2px 7px', borderRadius: '4px', background: 'rgba(0, 229, 255, 0.14)', color: '#00e5ff' }}>
                          {mod.category}
                        </span>
                      </div>
                      <div style={{ color: '#9ca3af', fontSize: '12px', lineHeight: 1.4 }}>{mod.impact}</div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={() => optimization.handleInstallOptimizationMod(mod, {
                          onPackRescanned,
                          onFallbackStore: onSearchModInStore,
                        })}
                        disabled={Boolean(optimization.installingModId)}
                        style={{
                          flex: 1,
                          background: '#00e67a',
                          color: '#0d0f12',
                          border: 'none',
                          padding: '7px 10px',
                          borderRadius: '6px',
                          fontWeight: 'bold',
                          fontSize: '12px',
                          cursor: optimization.installingModId ? 'wait' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                        }}
                      >
                        {isInstalling ? <RefreshCw size={13} className="spin" /> : <Download size={13} />}
                        {isInstalling ? 'Instalando...' : 'Instalar (1 clic)'}
                      </button>
                      {onSearchModInStore && (
                        <button
                          onClick={() => onSearchModInStore(mod.name)}
                          title={`Buscar ${mod.name} en la Tienda`}
                          style={{
                            background: '#1a1d24',
                            color: '#9ca3af',
                            border: '1px solid #2a2e36',
                            padding: '7px 9px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Search size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default OptimizerPanel;

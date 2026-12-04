import { memo } from 'react';

const CATEGORY_LABELS = [
  { id: 'gpu_vram', label: 'GPU / VRAM', desc: 'Sodium, Embeddium, Oculus, Iris (niebla, iluminacion suave, shaders)' },
  { id: 'cpu_maps', label: 'CPU / Minimapas', desc: 'Xaero Minimap, World Map y JourneyMap (frecuencia y cuevas)' },
  { id: 'cpu_entities', label: 'CPU / Entidades', desc: 'EntityCulling, Alexs Mobs, Ice and Fire, PhysicsMod' },
  { id: 'engine_system', label: 'Motor / Red', desc: 'BetterFPSDist, ParticleCulling, Connectivity, Farsight, Forge Client' },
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

const OptimizerPanel = memo(function OptimizerPanel({ optimization }) {
  return (
    <div style={{ maxWidth: '760px' }}>
      <h2 style={{ color: '#ff4d6a', marginTop: 0 }}>Optimizador Inteligente de Configuraciones</h2>
      <p style={{ color: '#9ca3af', marginBottom: '20px', fontSize: '14px' }}>
        Ajusta automaticamente archivos <code style={{ color: '#f8f9fa' }}>.toml</code>, <code style={{ color: '#f8f9fa' }}>.json</code> y <code style={{ color: '#f8f9fa' }}>.properties</code> dentro de <code style={{ color: '#00e5ff' }}>config/</code> (incluyendo subcarpetas) creando respaldo previo para poder revertir en cualquier momento.
      </p>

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
                      border: checked ? '1px solid #ff4d6a' : '1px solid #2a2e36'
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

          <button
            onClick={optimization.handleOptimizationStart}
            style={{
              background: '#ff4d6a', color: '#0d0f12', border: 'none',
              padding: '14px', borderRadius: '8px', fontWeight: 'bold',
              fontSize: '15px', cursor: 'pointer'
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
            <h3 style={{ color: '#00e67a', margin: 0 }}>Optimizacion Activa</h3>
            <p style={{ color: '#9ca3af', margin: 0 }}>{optimization.optimizerMessage || 'Hay un respaldo activo de configuraciones optimizadas.'}</p>
          </div>
          {optimization.optimizerResults.length > 0 && (
            <div style={cardStyle}>
              <h4 style={{ color: '#f8f9fa', margin: 0 }}>Archivos Ajustados</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {optimization.optimizerResults.map((r, i) => (
                  <div key={i} style={{ padding: '10px 14px', borderRadius: '8px', background: '#0d0f12', borderLeft: '4px solid #00e67a', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ color: '#00e67a', fontWeight: 'bold', fontSize: '12px' }}>[OK]</span>
                    <span style={{ color: '#f8f9fa', fontFamily: 'var(--font-mono)', fontSize: '13px' }}>{r.file}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <button
            onClick={optimization.handleOptimizationRollback}
            style={{
              background: '#ffc42e', color: '#0d0f12', border: 'none',
              padding: '14px', borderRadius: '8px', fontWeight: 'bold',
              fontSize: '14px', cursor: 'pointer'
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
            Ningun archivo actual de <code style={{ color: '#f8f9fa' }}>config/</code> requirio cambios con las categorias elegidas (ejecuta Minecraft al menos una vez para que los mods generen sus configs).
          </p>
          <button
            onClick={() => { optimization.setOptimizerStep('idle'); optimization.setOptimizerResults([]); }}
            style={{ background: '#262b33', color: '#f8f9fa', border: '1px solid #2a2e36', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', alignSelf: 'center' }}
          >
            Volver a Opciones
          </button>
        </div>
      )}
    </div>
  );
});

export default OptimizerPanel;

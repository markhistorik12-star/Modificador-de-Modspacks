import { memo } from 'react';

const PerformancePanel = memo(function PerformancePanel({
  packName,
  performance,
  performanceSearch,
  setPerformanceSearch,
  onCalculateImpact,
  onDeleteMod,
}) {
  const filteredMods = performance.modsOrdenados.filter(
    mod => !performanceSearch || mod.label.toLowerCase().includes(performanceSearch.toLowerCase())
  );

  return (
    <div className="tab-content" style={{ padding: 'var(--space-10)', maxWidth: '900px', margin: '0 auto', paddingBottom: '100px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-8)' }}>
        <div>
          <h2 style={{ color: '#ff8c42', margin: 0, fontSize: '28px' }}>Monitor de Rendimiento</h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: 'var(--space-1)' }}>
            Analisis heuristico de carga para <b>{packName || 'tu modpack'}</b>.
          </p>
        </div>
      </div>

      <div style={{ background: 'var(--bg-surface)', borderRadius: 'var(--radius-xl)', border: '1px solid var(--border-subtle)', padding: 'var(--space-5)', marginBottom: 'var(--space-8)', display: 'flex', gap: 'var(--space-5)' }}>
        <div className="stat-card accent-primary">
          <div className="topbar-label" style={{ marginBottom: 'var(--space-2)' }}>PROCESADOR (CPU)</div>
          <div style={{ color: 'var(--text-primary)', fontSize: 'var(--text-md)', marginTop: 'var(--space-1)' }}>
            {performance.hardwareSpecs?.cpu ? `${performance.hardwareSpecs.cpu.manufacturer} ${performance.hardwareSpecs.cpu.brand}` : 'Escaneando...'}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
            {performance.hardwareSpecs?.cpu?.logicalCores ? `${performance.hardwareSpecs.cpu.logicalCores} Hilos Logicos` : ''}
          </div>
        </div>
        <div className="stat-card accent-success">
          <div className="topbar-label" style={{ marginBottom: 'var(--space-2)' }}>MEMORIA (RAM)</div>
          <div style={{ color: 'var(--text-primary)', fontSize: 'var(--text-xl)', marginTop: 'var(--space-1)' }}>
            {performance.hardwareSpecs?.ram ? `${performance.hardwareSpecs.ram.totalGB} GB Total` : 'Escaneando...'}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
            {performance.hardwareSpecs?.ram ? `${performance.hardwareSpecs.ram.availableGB} GB Libres` : ''}
          </div>
        </div>
        <div className="stat-card accent-error">
          <div className="topbar-label" style={{ marginBottom: 'var(--space-2)' }}>GRAFICOS (GPU)</div>
          <div style={{ color: 'var(--text-primary)', fontSize: 'var(--text-md)', marginTop: 'var(--space-1)' }}>
            {performance.hardwareSpecs?.gpu ? `${performance.hardwareSpecs.gpu.vendor} ${performance.hardwareSpecs.gpu.model}` : 'Buscando Dedicada...'}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
            {performance.hardwareSpecs?.gpu ? `${performance.hardwareSpecs.gpu.vramGB} GB VRAM` : ''}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
        <h3 style={{ color: 'var(--text-primary)', margin: 0 }}>Lista de Modulos Instalados ({performance.modsOrdenados.length})</h3>
        <button
          data-tooltip="Analiza el peso de cada mod segun su tamano, tipo y cantidad de archivos de configuracion."
          onClick={onCalculateImpact}
          disabled={performance.isCalculatingImpact || performance.modsOrdenados.length === 0}
          className="btn btn-warning"
          style={{ cursor: performance.isCalculatingImpact ? 'wait' : 'pointer' }}
        >
          {performance.isCalculatingImpact ? 'Analizando Archivos...' : 'Calcular Peso Heuristico'}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
        <input
          type="text"
          placeholder="Buscar mod por nombre..."
          value={performanceSearch}
          onChange={e => setPerformanceSearch(e.target.value)}
          className="input"
          style={{ flex: 1, color: 'var(--text-primary)' }}
        />
        {performanceSearch && (
          <span style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)', whiteSpace: 'nowrap' }}>
            {filteredMods.length} resultado{filteredMods.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {filteredMods.map((mod) => {
          const originalIndex = performance.modsOrdenados.indexOf(mod);
          const { hasImpact, isOpt, color, barWidth } = performance.modImpactStyles[originalIndex] || {};
          return (
            <div key={mod.id} style={{ background: 'var(--bg-surface)', padding: 'var(--space-4) var(--space-5)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 'var(--space-5)' }}>
              <div style={{ width: '250px', flexShrink: 0 }}>
                <div style={{ color: 'var(--text-primary)', fontWeight: 'bold', fontSize: 'var(--text-md)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{mod.label}</div>
                <div style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
                  {!hasImpact ? 'Pendiente de calculo' : (isOpt ? 'Modulo de Optimizacion' : 'Modulo de Contenido')}
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-1)', fontSize: 'var(--text-xs)' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Impacto Proyectado</span>
                  <span style={{ color, fontWeight: 'bold' }}>
                    {!hasImpact ? '-- pts' : (isOpt ? 'REDUCE CARGA' : `${mod.impact} pts`)}
                  </span>
                </div>
                <div className="progress-bar">
                  <div className="progress-bar-fill" style={{ width: `${barWidth}%`, background: isOpt ? 'linear-gradient(90deg, var(--bg-surface), var(--accent-success))' : color }} />
                </div>
              </div>
              <button
                data-tooltip={`Eliminar ${mod.label} del modpack`}
                onClick={() => onDeleteMod(mod.id)}
                className="btn"
                style={{
                  background: 'transparent',
                  color: 'var(--accent-error)',
                  border: '1px solid var(--accent-error)',
                  padding: '8px 12px',
                  flexShrink: 0,
                  fontSize: 'var(--text-sm)'
                }}
              >
                Eliminar
              </button>
            </div>
          );
        })}
        {performance.modsOrdenados.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 'var(--space-10)' }}>No hay mods cargados en el ecosistema.</div>
        )}
        {performance.modsOrdenados.length > 0 && filteredMods.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 'var(--space-8)' }}>Sin resultados para &quot;{performanceSearch}&quot;.</div>
        )}
      </div>
    </div>
  );
});

export default PerformancePanel;

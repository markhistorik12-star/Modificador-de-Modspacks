import { memo } from 'react';

const DiagnosisModal = memo(function DiagnosisModal({ report, onClose }) {
  if (!report) return null;

  const weight = report.weightReport;
  const weightColor = weight
    ? (weight.score <= 3 ? '#00e67a' : weight.score <= 5 ? '#ffc42e' : weight.score <= 7 ? '#ff8c42' : '#ff4d6a')
    : '#00e67a';

  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 3000, background: 'rgba(17, 17, 27, 0.9)', backdropFilter: 'blur(5px)', display: 'flex', justifyContent: 'center', alignItems: 'center' }} onClick={onClose}>
      <div className="animate-modal" style={{ background: '#1a1d24', border: `2px solid ${report.errors.length > 0 ? '#ff4d6a' : '#00e67a'}`, borderRadius: '12px', width: '600px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', boxShadow: '0 10px 40px rgba(0,0,0,0.8)', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: '20px', borderBottom: '1px solid #2a2e36', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#1a1d24' }}>
          <h2 style={{ margin: 0, color: report.errors.length > 0 ? '#ff4d6a' : '#00e67a', display: 'flex', alignItems: 'center', gap: '10px' }}>
            {report.errors.length > 0 ? '[x] Conflictos Detectados' : '[OK] Pack Saludable'}
          </h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#9ca3af', fontSize: '20px', cursor: 'pointer' }}>x</button>
        </div>

        <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', gap: '15px', justifyContent: 'space-between' }}>
            <div style={{ background: '#0d0f12', padding: '15px', borderRadius: '8px', flex: 1, textAlign: 'center', border: '1px solid #2a2e36' }}>
              <div style={{ color: '#f8f9fa', fontSize: '24px', fontWeight: 'bold' }}>{report.total}</div>
              <div style={{ color: '#9ca3af', fontSize: '12px' }}>Total Mods</div>
            </div>
            <div style={{ background: '#0d0f12', padding: '15px', borderRadius: '8px', flex: 1, textAlign: 'center', border: '1px solid #00e67a' }}>
              <div style={{ color: '#00e67a', fontSize: '24px', fontWeight: 'bold' }}>{report.okCount}</div>
              <div style={{ color: '#00e67a', fontSize: '12px' }}>Mods Validos</div>
            </div>
            <div style={{ background: '#0d0f12', padding: '15px', borderRadius: '8px', flex: 1, textAlign: 'center', border: '1px solid #ff4d6a' }}>
              <div style={{ color: '#ff4d6a', fontSize: '24px', fontWeight: 'bold' }}>{report.errors.length}</div>
              <div style={{ color: '#ff4d6a', fontSize: '12px' }}>Errores Criticos</div>
            </div>
          </div>

          {weight && (
            <div style={{ background: '#1a1d24', borderRadius: '12px', border: '1px solid #2a2e36', padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ margin: 0, color: '#ff8c42', fontSize: '16px' }}>Peso del Modpack</h3>
                <span style={{ fontSize: '24px', fontWeight: 'bold', color: weightColor }}>{weight.score}/10</span>
              </div>
              <div style={{ display: 'flex', gap: '4px', marginBottom: '12px' }}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => (
                  <div key={i} style={{ flex: 1, height: '8px', background: i <= weight.score ? weightColor : '#2a2e36', borderRadius: '4px' }} />
                ))}
              </div>
              <div style={{ color: '#9ca3af', fontSize: '13px', textAlign: 'center', marginBottom: '15px' }}>
                {weight.score <= 3 ? '[OK] Ligero: excelente rendimiento' :
                 weight.score <= 5 ? '[WARN] Moderado: rendimiento aceptable' :
                 weight.score <= 7 ? '[WARN] Pesado: considera optimizar' :
                 '[ERROR] Muy pesado: se recomienda optimizar'}
              </div>
              <div style={{ display: 'flex', gap: '15px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <div style={{ background: '#0d0f12', padding: '10px 16px', borderRadius: '8px', textAlign: 'center', border: '1px solid #2a2e36' }}>
                  <div style={{ color: '#f8f9fa', fontSize: '18px', fontWeight: 'bold' }}>Mods: {weight.totalMods}</div>
                  <div style={{ color: '#9ca3af', fontSize: '11px' }}>Mods</div>
                </div>
                <div style={{ background: '#0d0f12', padding: '10px 16px', borderRadius: '8px', textAlign: 'center', border: '1px solid #2a2e36' }}>
                  <div style={{ color: '#00e5ff', fontSize: '18px', fontWeight: 'bold' }}>{weight.totalSizeMB} MB</div>
                  <div style={{ color: '#9ca3af', fontSize: '11px' }}>Peso Total</div>
                </div>
                <div style={{ background: '#0d0f12', padding: '10px 16px', borderRadius: '8px', textAlign: 'center', border: '1px solid #00e67a' }}>
                  <div style={{ color: '#00e67a', fontSize: '18px', fontWeight: 'bold' }}>Opt: {weight.optimizationCount}</div>
                  <div style={{ color: '#9ca3af', fontSize: '11px' }}>Optimizacion</div>
                </div>
                <div style={{ background: '#0d0f12', padding: '10px 16px', borderRadius: '8px', textAlign: 'center', border: '1px solid #ff4d6a' }}>
                  <div style={{ color: '#ff4d6a', fontSize: '18px', fontWeight: 'bold' }}>Heavy: {weight.heavyCount}</div>
                  <div style={{ color: '#9ca3af', fontSize: '11px' }}>Mods Pesados</div>
                </div>
              </div>
            </div>
          )}

          {report.errors.length > 0 && (
            <div>
              <h3 style={{ color: '#ff4d6a', margin: '0 0 10px 0', fontSize: '16px' }}>Errores que causaran crasheos:</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {report.errors.map((err, i) => (
                  <div key={i} style={{ background: 'rgba(243, 139, 168, 0.1)', borderLeft: '4px solid #ff4d6a', padding: '10px 15px', color: '#f8f9fa', fontSize: '14px', borderRadius: '0 6px 6px 0' }}>{err}</div>
                ))}
              </div>
            </div>
          )}

          {report.warnings.length > 0 && (
            <div>
              <h3 style={{ color: '#ffc42e', margin: '0 0 10px 0', fontSize: '16px' }}>Advertencias (Desconocidos):</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {report.warnings.map((warn, i) => (
                  <div key={i} style={{ background: 'rgba(249, 226, 175, 0.05)', borderLeft: '4px solid #ffc42e', padding: '10px 15px', color: '#9ca3af', fontSize: '13px', borderRadius: '0 6px 6px 0' }}>{warn}</div>
                ))}
              </div>
            </div>
          )}

          {report.errors.length === 0 && report.warnings.length === 0 && (
            <div style={{ textAlign: 'center', color: '#9ca3af', padding: '20px 0' }}>
              Todo parece estar en perfecto orden. Listo para exportar y jugar.
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default DiagnosisModal;

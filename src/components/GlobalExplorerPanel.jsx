import { useMemo, memo } from 'react';

const analyzeFilePurpose = (fileName) => {
  const name = fileName.toLowerCase();
  if (!name.includes('.')) {
    if (name.includes('pack')) return 'Contenedor de recursos externos (Texturas, Datapacks o Shaders).';
    if (name.includes('config')) return 'Repositorio de ajustes tecnicos de los mods instalados.';
    if (name.includes('script')) return 'Carpeta de modificaciones de logica y balance (Tweaks).';
    if (name.includes('save') || name.includes('world')) return 'Almacenamiento de partidas y datos de nivel.';
    return 'Directorio de soporte del sistema de juego.';
  }
  if (name.includes('option')) return 'Ajustes de interfaz, controles y rendimiento grafico del usuario.';
  if (name.includes('manifest') || name.includes('instance')) return 'Indice de dependencias: define que mods y versiones requiere este pack.';
  if (name.includes('log')) return 'Registro de eventos: documenta errores y procesos de carga en tiempo real.';
  if (name.includes('server')) return 'Configuracion de conectividad y reglas para modo multijugador.';
  const ext = name.split('.').pop();
  const techMap = {
    toml: 'Archivo de configuracion moderno (formato legible).',
    cfg: 'Configuracion clasica de Forge para variables de juego.',
    json: 'Estructura de datos para metadatos o sistema.',
    txt: 'Documentacion simple o parametros de texto.',
    zs: 'Script de CraftTweaker: codigo que altera recetas.',
    jar: 'Binario Java: archivo ejecutable del mod.',
  };
  return techMap[ext] || 'Archivo de datos auxiliares para el funcionamiento del modpack.';
};

const GlobalExplorerPanel = memo(function GlobalExplorerPanel({
  packName,
  rootFiles,
  searchTerm,
  setSearchTerm,
  onOpenFile,
}) {
  const filteredFiles = useMemo(() => {
    return rootFiles.filter(file => {
      if (!searchTerm) return true;
      const lowerFile = file.toLowerCase();
      const lowerSearch = searchTerm.toLowerCase();
      const description = analyzeFilePurpose(file).toLowerCase();
      return lowerFile.includes(lowerSearch) || description.includes(lowerSearch);
    });
  }, [rootFiles, searchTerm]);

  return (
    <div className="tab-content" style={{ padding: 'var(--space-10)', maxWidth: '800px', margin: '0 auto', paddingBottom: '100px' }}>
      <h2>Configuraciones Globales</h2>
      <p style={{ color: '#9ca3af', marginBottom: '20px' }}>Estructura del directorio detectado en {packName}</p>
      {rootFiles.length > 0 && (
        <input
          type="text"
          placeholder="Buscar (Extension o Funcion)..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            width: '100%', padding: '12px 15px', marginBottom: '20px',
            borderRadius: '8px', border: '1px solid #2a2e36',
            background: '#1a1d24', color: '#f8f9fa', outline: 'none',
            fontSize: '14px', boxSizing: 'border-box'
          }}
        />
      )}
      <div style={{ background: '#1a1d24', padding: '20px', borderRadius: '12px', border: '1px solid #2a2e36' }}>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {rootFiles.length > 0 ? (
            filteredFiles.length > 0 ? filteredFiles.map((file, i) => (
              <li key={i} style={{ marginBottom: '12px', padding: '12px', background: '#0d0f12', borderRadius: '8px', border: '1px solid #2a2e36', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <b style={{ color: '#00e5ff' }}>{file.includes('.') ? '[FILE]' : '[DIR]'} {file}</b>
                  </div>
                  <p style={{ margin: 0, color: '#9ca3af', fontSize: '13px', fontStyle: 'italic' }}>{analyzeFilePurpose(file)}</p>
                </div>
                <button onClick={() => onOpenFile(file)} style={{ background: '#00e5ff', color: '#0d0f12', border: 'none', padding: '8px 15px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', flexShrink: 0 }}>
                  Abrir
                </button>
              </li>
            )) : <li style={{ color: '#ff4d6a', textAlign: 'center', padding: '20px' }}>Cero coincidencias de busqueda.</li>
          ) : <li style={{ color: '#ff4d6a', textAlign: 'center', padding: '20px' }}>Directorio vacio.</li>}
        </ul>
      </div>
    </div>
  );
});

export default GlobalExplorerPanel;

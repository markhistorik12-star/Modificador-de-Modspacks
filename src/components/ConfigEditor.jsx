import { useState, useMemo, useCallback, memo } from 'react';
import Editor from '@monaco-editor/react';

function detectFormat(fileName = '') {
  const lower = String(fileName).toLowerCase();
  if (lower.endsWith('.json') || lower.endsWith('.json5')) return 'json';
  if (lower.endsWith('.toml')) return 'toml';
  if (lower.endsWith('.properties') || lower.endsWith('.cfg') || lower.endsWith('.conf') || lower.endsWith('.ini')) return 'properties';
  return 'text';
}

function getMonacoLanguage(format, fileName = '') {
  if (format === 'json') return 'json';
  if (format === 'toml' || format === 'properties') return 'ini';
  if (String(fileName).toLowerCase().endsWith('.js')) return 'javascript';
  return 'plaintext';
}

function validateSyntaxLocal(format, content) {
  if (format === 'json') {
    try {
      JSON.parse(content);
      return { valid: true, error: null };
    } catch (err) {
      return { valid: false, error: `JSON invalido: ${err.message}` };
    }
  }
  if (format === 'toml') {
    const lines = content.split(/\r?\n/);
    let bracketDepth = 0;
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].trim();
      if (!t || t.startsWith('#')) continue;
      if (bracketDepth === 0 && !/^\[+\s*[^\]]+\s*\]+$/.test(t) && !t.includes('=')) {
        return { valid: false, error: `TOML invalido en linea ${i + 1}: falta '=' o corchetes de seccion.` };
      }
      bracketDepth += (t.match(/\[/g) || []).length - (t.match(/\]/g) || []).length;
      if (bracketDepth < 0) {
        return { valid: false, error: `TOML invalido en linea ${i + 1}: corchete ']' sin abrir.` };
      }
    }
    if (bracketDepth !== 0) {
      return { valid: false, error: 'TOML invalido: arreglo o seccion sin cerrar.' };
    }
  }
  return { valid: true, error: null };
}

// Aplana un objeto JSON anidado en filas editables { path, key, value, valueType }
function flattenJsonEntries(obj, prefix = '', out = []) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      flattenJsonEntries(v, fullKey, out);
    } else {
      const valueType = Array.isArray(v) ? 'array' : (v === null ? 'null' : typeof v);
      out.push({
        key: fullKey,
        value: valueType === 'array' ? JSON.stringify(v) : (v === null ? 'null' : String(v)),
        valueType,
      });
    }
  }
  return out;
}

function setNestedJsonValue(rootObj, dottedKey, rawValue, valueType) {
  const clone = structuredClone(rootObj);
  const parts = dottedKey.split('.');
  let cur = clone;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  const leaf = parts[parts.length - 1];
  if (valueType === 'boolean') {
    cur[leaf] = rawValue === 'true' || rawValue === true;
  } else if (valueType === 'number') {
    const num = Number(rawValue);
    cur[leaf] = Number.isFinite(num) ? num : rawValue;
  } else if (valueType === 'array') {
    cur[leaf] = JSON.parse(rawValue);
  } else if (valueType === 'null' && rawValue === 'null') {
    cur[leaf] = null;
  } else {
    cur[leaf] = rawValue;
  }
  return clone;
}

// Parsea lineas de TOML / properties / cfg preservando secciones, comentarios inline y arreglos multilinea
function parseLineBasedConfig(content, format) {
  const rawLines = content.split(/\r?\n/);
  const result = [];
  let inMultilineArray = false;
  let currentSection = '';

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (inMultilineArray) {
      result.push({ id: i, type: 'multiline', section: currentSection, original: line });
      if (trimmed.includes(']')) inMultilineArray = false;
      continue;
    }

    if (trimmed === '') {
      result.push({ id: i, type: 'blank', section: currentSection, original: line });
      continue;
    }

    if (trimmed.startsWith('#') || trimmed.startsWith(';') || trimmed.startsWith('!') || trimmed.startsWith('//')) {
      result.push({ id: i, type: 'comment', section: currentSection, original: line });
      continue;
    }

    if (format === 'toml' && /^\[+\s*[^\]]+\s*\]+$/.test(trimmed)) {
      currentSection = trimmed;
      result.push({ id: i, type: 'section', section: currentSection, label: trimmed, original: line });
      continue;
    }

    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) {
      result.push({ id: i, type: 'text', section: currentSection, original: line });
      continue;
    }

    const rawKeyPart = line.slice(0, eqIdx);
    const rawValPart = line.slice(eqIdx + 1);
    const trimmedKey = rawKeyPart.trim();

    // Separar comentario inline fuera de comillas (ej: max_fps = 120 # comentario)
    let valuePart = rawValPart;
    let inlineComment = '';
    let inQuotes = false;
    let quoteChar = '';
    for (let c = 0; c < rawValPart.length; c++) {
      const ch = rawValPart[c];
      if ((ch === '"' || ch === "'") && rawValPart[c - 1] !== '\\') {
        if (!inQuotes) { inQuotes = true; quoteChar = ch; }
        else if (ch === quoteChar) { inQuotes = false; quoteChar = ''; }
      } else if (ch === '#' && !inQuotes) {
        valuePart = rawValPart.slice(0, c);
        inlineComment = rawValPart.slice(c);
        break;
      }
    }

    const trimmedVal = valuePart.trim();
    // Detectar inicio de arreglo multilinea (ej: blacklist = [\n ... \n])
    const openBrackets = (trimmedVal.match(/\[/g) || []).length;
    const closeBrackets = (trimmedVal.match(/\]/g) || []).length;
    if (openBrackets > closeBrackets) {
      inMultilineArray = true;
      result.push({
        id: i,
        type: 'multiline-start',
        section: currentSection,
        key: trimmedKey,
        original: line,
      });
      continue;
    }

    const isBool = trimmedVal === 'true' || trimmedVal === 'false';
    const leadingSpace = rawKeyPart.match(/^\s*/)?.[0] || '';
    const sep = format === 'toml' ? ' = ' : '=';

    result.push({
      id: i,
      type: 'setting',
      section: currentSection,
      leadingSpace,
      key: trimmedKey,
      sep,
      value: trimmedVal,
      inlineComment: inlineComment ? ` ${inlineComment.trim()}` : '',
      isBool,
      original: line,
    });
  }

  return result;
}

const ConfigEditor = memo(function ConfigEditor({ fileName, initialContent, onClose, onSave, onOpenExternal }) {
  const format = useMemo(() => detectFormat(fileName), [fileName]);
  const [rawContent, setRawContent] = useState(initialContent || '');
  const [activeMode, setActiveMode] = useState(() => (format === 'text' ? 'raw' : 'visual'));
  const [searchKey, setSearchKey] = useState('');
  const [saveError, setSaveError] = useState(null);

  const validation = useMemo(() => validateSyntaxLocal(format, rawContent), [format, rawContent]);

  const jsonParsed = useMemo(() => {
    if (format !== 'json') return { ok: false, data: null, entries: [] };
    try {
      const data = JSON.parse(rawContent);
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        return { ok: true, data, entries: flattenJsonEntries(data) };
      }
      return { ok: false, data: null, entries: [] };
    } catch {
      return { ok: false, data: null, entries: [] };
    }
  }, [format, rawContent]);

  const parsedLines = useMemo(() => {
    if (format === 'json' || format === 'text') return [];
    return parseLineBasedConfig(rawContent, format);
  }, [format, rawContent]);

  const handleLineChange = useCallback((lineId, newValue) => {
    setSaveError(null);
    const lines = rawContent.split(/\r?\n/);
    const target = parsedLines.find(l => l.id === lineId);
    if (!target || target.type !== 'setting') return;
    lines[lineId] = `${target.leadingSpace}${target.key}${target.sep}${newValue}${target.inlineComment}`;
    setRawContent(lines.join('\n'));
  }, [rawContent, parsedLines]);

  const handleJsonChange = useCallback((dottedKey, newValue, valueType) => {
    setSaveError(null);
    if (!jsonParsed.ok || !jsonParsed.data) return;
    try {
      const updated = setNestedJsonValue(jsonParsed.data, dottedKey, newValue, valueType);
      setRawContent(JSON.stringify(updated, null, 2));
    } catch (err) {
      setSaveError(`Valor invalido para ${dottedKey}: ${err.message}`);
    }
  }, [jsonParsed]);

  const handleSave = useCallback(async () => {
    const localCheck = validateSyntaxLocal(format, rawContent);
    if (!localCheck.valid) {
      setSaveError(localCheck.error);
      return;
    }
    if ((format === 'toml' || format === 'json') && window.electronAPI?.validateConfig) {
      const serverCheck = await window.electronAPI.validateConfig(format, rawContent);
      if (serverCheck && !serverCheck.valid) {
        setSaveError(serverCheck.error);
        return;
      }
    }
    setSaveError(null);
    onSave(rawContent);
  }, [format, rawContent, onSave]);

  const lowerSearch = searchKey.trim().toLowerCase();

  const filteredJsonEntries = useMemo(() => {
    if (!lowerSearch) return jsonParsed.entries;
    return jsonParsed.entries.filter(
      e => e.key.toLowerCase().includes(lowerSearch) || e.value.toLowerCase().includes(lowerSearch)
    );
  }, [jsonParsed.entries, lowerSearch]);

  const filteredLines = useMemo(() => {
    if (!lowerSearch) return parsedLines;
    return parsedLines.filter(l => {
      if (l.type === 'setting') {
        return (
          l.key.toLowerCase().includes(lowerSearch) ||
          l.value.toLowerCase().includes(lowerSearch) ||
          (l.section && l.section.toLowerCase().includes(lowerSearch))
        );
      }
      if (l.type === 'section') {
        return l.label.toLowerCase().includes(lowerSearch);
      }
      return false;
    });
  }, [parsedLines, lowerSearch]);

  return (
    <div style={{
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(13, 15, 18, 0.85)', backdropFilter: 'blur(5px)',
      zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center'
    }}>
      <div style={{
        background: '#1a1d24', border: '2px solid #00e5ff', borderRadius: '12px',
        width: '780px', maxWidth: '94vw', height: '84vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 10px 30px rgba(0,0,0,0.8)', overflow: 'hidden'
      }}>
        {/* Cabecera */}
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #2a2e36', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <h3 style={{ margin: 0, color: '#00e5ff', fontSize: '16px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Config: {fileName}
            </h3>
            <span style={{
              fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px',
              background: '#0d0f12', border: '1px solid #2a2e36', color: '#9ca3af', textTransform: 'uppercase'
            }}>
              {format}
            </span>
            <span style={{
              fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px',
              background: validation.valid ? 'rgba(0, 230, 122, 0.14)' : 'rgba(255, 77, 106, 0.16)',
              color: validation.valid ? '#00e67a' : '#ff4d6a',
              border: `1px solid ${validation.valid ? 'rgba(0, 230, 122, 0.4)' : 'rgba(255, 77, 106, 0.4)'}`
            }}>
              {validation.valid ? 'Sintaxis valida' : 'Error de sintaxis'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', background: '#0d0f12', borderRadius: '8px', border: '1px solid #2a2e36', overflow: 'hidden' }}>
              <button
                onClick={() => setActiveMode('visual')}
                style={{
                  padding: '6px 12px', border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: 700,
                  background: activeMode === 'visual' ? '#00e5ff' : 'transparent',
                  color: activeMode === 'visual' ? '#0d0f12' : '#9ca3af'
                }}
              >
                Editor Visual
              </button>
              <button
                onClick={() => setActiveMode('raw')}
                style={{
                  padding: '6px 12px', border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: 700,
                  background: activeMode === 'raw' ? '#00e5ff' : 'transparent',
                  color: activeMode === 'raw' ? '#0d0f12' : '#9ca3af'
                }}
              >
                Vista RAW (Monaco)
              </button>
            </div>
            <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#ff4d6a', fontSize: '20px', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>x</button>
          </div>
        </div>

        {/* Barra de error de sintaxis */}
        {(saveError || !validation.valid) && (
          <div style={{ padding: '10px 20px', background: 'rgba(255, 77, 106, 0.14)', borderBottom: '1px solid #ff4d6a', color: '#ff4d6a', fontSize: '12px', fontFamily: 'var(--font-mono)' }}>
            {saveError || validation.error}
          </div>
        )}

        {/* Buscador de claves (solo en modo visual) */}
        {activeMode === 'visual' && (
          <div style={{ padding: '12px 20px', borderBottom: '1px solid #2a2e36', display: 'flex', gap: '10px', alignItems: 'center', background: '#151820' }}>
            <input
              type="text"
              placeholder="Buscar clave, seccion o valor..."
              value={searchKey}
              onChange={(e) => setSearchKey(e.target.value)}
              style={{
                flex: 1, padding: '8px 12px', borderRadius: '6px',
                border: '1px solid #2a2e36', background: '#0d0f12', color: '#f8f9fa',
                outline: 'none', fontSize: '13px'
              }}
            />
            {searchKey && (
              <button onClick={() => setSearchKey('')} style={{ background: '#2a2e36', border: 'none', color: '#f8f9fa', padding: '7px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}>
                Limpiar
              </button>
            )}
          </div>
        )}

        {/* Cuerpo del Editor */}
        {activeMode === 'raw' ? (
          <div style={{ flex: 1, minHeight: 0 }}>
            <Editor
              height="100%"
              language={getMonacoLanguage(format, fileName)}
              theme="vs-dark"
              value={rawContent}
              onChange={(val) => { setRawContent(val ?? ''); setSaveError(null); }}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                wordWrap: 'on',
                automaticLayout: true,
                scrollBeyondLastLine: false,
              }}
            />
          </div>
        ) : format === 'json' ? (
          <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {!jsonParsed.ok ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#ffc42e', background: '#0d0f12', borderRadius: '8px', border: '1px solid #2a2e36' }}>
                <p style={{ margin: '0 0 12px 0' }}>Este JSON no es un objeto plano/anidado valido o tiene errores de sintaxis.</p>
                <button onClick={() => setActiveMode('raw')} style={{ background: '#00e5ff', color: '#0d0f12', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
                  Abrir en Vista RAW (Monaco)
                </button>
              </div>
            ) : filteredJsonEntries.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#9ca3af', padding: '24px' }}>Sin claves coincidentes.</div>
            ) : (
              filteredJsonEntries.map((entry) => (
                <div key={entry.key} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px',
                  background: '#0d0f12', padding: '10px 14px', borderRadius: '8px', border: '1px solid #2a2e36'
                }}>
                  <span style={{ color: '#f8f9fa', fontSize: '13px', fontFamily: 'var(--font-mono)', wordBreak: 'break-all' }}>{entry.key}</span>
                  {entry.valueType === 'boolean' ? (
                    <button
                      onClick={() => handleJsonChange(entry.key, entry.value === 'true' ? 'false' : 'true', 'boolean')}
                      style={{
                        background: entry.value === 'true' ? '#00e67a' : '#ff4d6a',
                        color: '#0d0f12', border: 'none', padding: '5px 15px', borderRadius: '20px',
                        fontWeight: 'bold', cursor: 'pointer', width: '74px', flexShrink: 0
                      }}
                    >
                      {entry.value.toUpperCase()}
                    </button>
                  ) : (
                    <input
                      type={entry.valueType === 'number' ? 'number' : 'text'}
                      value={entry.value}
                      onChange={(e) => handleJsonChange(entry.key, e.target.value, entry.valueType)}
                      style={{
                        background: '#1a1d24', border: '1px solid #2a2e36', color: '#00e5ff',
                        padding: '6px 10px', borderRadius: '4px', textAlign: 'right', outline: 'none',
                        width: entry.valueType === 'array' ? '260px' : '190px', fontFamily: 'var(--font-mono)', fontSize: '12px'
                      }}
                    />
                  )}
                </div>
              ))
            )}
          </div>
        ) : format === 'text' ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '12px', color: '#9ca3af', padding: '20px' }}>
            <p style={{ margin: 0 }}>Formato de texto libre: usa la Vista RAW con Monaco Editor para editarlo con seguridad.</p>
            <button onClick={() => setActiveMode('raw')} style={{ background: '#00e5ff', color: '#0d0f12', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
              Ir a Vista RAW
            </button>
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filteredLines.map((line) => {
              if (line.type === 'blank') return <div key={line.id} style={{ height: '6px' }} />;
              if (line.type === 'section') {
                return (
                  <div key={line.id} style={{
                    color: '#ffc42e', fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-mono)',
                    marginTop: '10px', paddingBottom: '4px', borderBottom: '1px solid #2a2e36'
                  }}>
                    {line.label}
                  </div>
                );
              }
              if (line.type === 'comment' || line.type === 'text') {
                return <div key={line.id} style={{ color: '#9ca3af', fontSize: '12px', fontStyle: 'italic', fontFamily: 'var(--font-mono)' }}>{line.original}</div>;
              }
              if (line.type === 'multiline-start') {
                return (
                  <div key={line.id} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: '#0d0f12', padding: '8px 14px', borderRadius: '8px', border: '1px dashed #ffc42e'
                  }}>
                    <span style={{ color: '#f8f9fa', fontSize: '13px', fontFamily: 'var(--font-mono)' }}>{line.key} (arreglo multilinea)</span>
                    <button onClick={() => setActiveMode('raw')} style={{ background: '#262b33', color: '#ffc42e', border: '1px solid #ffc42e', padding: '4px 10px', borderRadius: '6px', fontSize: '11px', cursor: 'pointer' }}>
                      Editar en RAW
                    </button>
                  </div>
                );
              }
              if (line.type === 'multiline') return null;

              return (
                <div key={line.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px',
                  background: '#0d0f12', padding: '10px 14px', borderRadius: '8px', border: '1px solid #2a2e36'
                }}>
                  <div style={{ minWidth: 0 }}>
                    <span style={{ color: '#f8f9fa', fontSize: '13px', fontFamily: 'var(--font-mono)' }}>{line.key}</span>
                    {line.inlineComment && (
                      <span style={{ color: '#6c7086', fontSize: '11px', marginLeft: '8px', fontStyle: 'italic' }}>{line.inlineComment}</span>
                    )}
                  </div>

                  {line.isBool ? (
                    <button
                      onClick={() => handleLineChange(line.id, line.value === 'true' ? 'false' : 'true')}
                      style={{
                        background: line.value === 'true' ? '#00e67a' : '#ff4d6a',
                        color: '#0d0f12', border: 'none', padding: '5px 15px', borderRadius: '20px',
                        fontWeight: 'bold', cursor: 'pointer', width: '74px', flexShrink: 0
                      }}
                    >
                      {line.value.toUpperCase()}
                    </button>
                  ) : (
                    <input
                      type="text"
                      value={line.value}
                      onChange={(e) => handleLineChange(line.id, e.target.value)}
                      style={{
                        background: '#1a1d24', border: '1px solid #2a2e36', color: '#00e5ff',
                        padding: '6px 10px', borderRadius: '4px', textAlign: 'right', outline: 'none',
                        width: '210px', fontFamily: 'var(--font-mono)', fontSize: '12px'
                      }}
                    />
                  )}
                </div>
              );
            })}
            {filteredLines.length === 0 && (
              <div style={{ textAlign: 'center', color: '#9ca3af', padding: '24px' }}>Sin claves coincidentes.</div>
            )}
          </div>
        )}

        {/* Footer */}
        <div style={{ padding: '14px 20px', borderTop: '1px solid #2a2e36', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button
            onClick={onOpenExternal}
            style={{
              background: '#00e5ff', color: '#0d0f12', border: 'none',
              padding: '9px 18px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer'
            }}
          >
            Abrir en Editor Externo
          </button>
          <button onClick={onClose} style={{ background: '#2a2e36', color: '#f8f9fa', border: 'none', padding: '9px 18px', borderRadius: '6px', cursor: 'pointer' }}>
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={!validation.valid}
            style={{
              background: validation.valid ? '#00e67a' : '#2a2e36',
              color: validation.valid ? '#0d0f12' : '#6c7086',
              border: 'none', padding: '9px 18px', borderRadius: '6px', fontWeight: 'bold',
              cursor: validation.valid ? 'pointer' : 'not-allowed'
            }}
          >
            Guardar Cambios
          </button>
        </div>
      </div>
    </div>
  );
});

export default ConfigEditor;

import { useState, useCallback } from 'react';

export function useDiagnosis() {
  const [diagnosticReport, setDiagnosticReport] = useState(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);

  const handleDiagnosePack = useCallback(async (packPath) => {
    if (!window.electronAPI || !packPath) return null;
    setIsDiagnosing(true);
    try {
      return await window.electronAPI.diagnoseModpack(packPath);
    } catch (err) {
      return { success: false, message: err?.message || 'Error inesperado durante el diagnostico.' };
    } finally {
      setIsDiagnosing(false);
    }
  }, []);

  return { diagnosticReport, setDiagnosticReport, isDiagnosing, setIsDiagnosing, handleDiagnosePack };
}

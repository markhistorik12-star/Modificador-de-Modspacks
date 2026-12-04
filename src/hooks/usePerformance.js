import { useState, useCallback, useEffect, useMemo } from 'react';

export function usePerformance(nodes) {
  const [hardwareSpecs, setHardwareSpecs] = useState(null);
  const [isCalculatingImpact, setIsCalculatingImpact] = useState(false);
  const [packInfo, setPackInfo] = useState(null);

  const modsOrdenados = useMemo(() => {
    return nodes
      .filter(n => n.type === 'mod')
      .map(n => ({
        id: n.id,
        label: n.data.label,
        impact: n.data.impactScore !== undefined ? n.data.impactScore : null
      }))
      .sort((a, b) => {
        if (a.impact === null || b.impact === null) return a.label.localeCompare(b.label);
        return b.impact - a.impact;
      });
  }, [nodes]);

  const modImpactStyles = useMemo(() => {
    return modsOrdenados.map(mod => {
      const hasImpact = mod.impact !== null;
      const isOpt = hasImpact && mod.impact < 0;
      const color = !hasImpact ? '#2a2e36' : (isOpt ? '#00e67a' : (mod.impact > 60 ? '#ff4d6a' : (mod.impact > 30 ? '#ffc42e' : '#00e5ff')));
      const barWidth = !hasImpact ? 0 : (isOpt ? 100 : Math.min(mod.impact, 100));
      return { hasImpact, isOpt, color, barWidth };
    });
  }, [modsOrdenados]);

  const handleCalculateImpact = useCallback(async (packPath) => {
    if (!window.electronAPI || !packPath) return null;
    setIsCalculatingImpact(true);
    try {
      const result = await window.electronAPI.calculateAllImpacts(packPath);
      if (result?.success) {
        return result.scores;
      }
      return null;
    } catch {
      return null;
    } finally {
      setIsCalculatingImpact(false);
    }
  }, []);

  useEffect(() => {
    const fetchHardware = async () => {
      if (!window.electronAPI?.getSystemSpecs) return;
      try {
        const specs = await window.electronAPI.getSystemSpecs();
        if (specs?.success) setHardwareSpecs(specs.data);
      } catch {
        // Hardware specs quedan en null si falla
      }
    };
    fetchHardware();
  }, []);

  return {
    hardwareSpecs, setHardwareSpecs,
    isCalculatingImpact, setIsCalculatingImpact,
    modsOrdenados, modImpactStyles,
    handleCalculateImpact,
    packInfo, setPackInfo,
  };
}

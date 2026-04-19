import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Personen, Terminbuchung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [personen, setPersonen] = useState<Personen[]>([]);
  const [terminbuchung, setTerminbuchung] = useState<Terminbuchung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [personenData, terminbuchungData] = await Promise.all([
        LivingAppsService.getPersonen(),
        LivingAppsService.getTerminbuchung(),
      ]);
      setPersonen(personenData);
      setTerminbuchung(terminbuchungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [personenData, terminbuchungData] = await Promise.all([
          LivingAppsService.getPersonen(),
          LivingAppsService.getTerminbuchung(),
        ]);
        setPersonen(personenData);
        setTerminbuchung(terminbuchungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  return { personen, setPersonen, terminbuchung, setTerminbuchung, loading, error, fetchAll };
}
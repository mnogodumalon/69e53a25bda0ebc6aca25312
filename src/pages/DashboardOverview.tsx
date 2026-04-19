import { useDashboardData } from '@/hooks/useDashboardData';
import type { Terminbuchung, Personen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { formatDate } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { TerminbuchungDialog } from '@/components/dialogs/TerminbuchungDialog';
import { PersonenDialog } from '@/components/dialogs/PersonenDialog';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconCalendar, IconClock,
  IconUser, IconMapPin, IconPhone, IconMail, IconSearch,
  IconChevronRight, IconUsers, IconCalendarEvent, IconBriefcase,
} from '@tabler/icons-react';
import { Input } from '@/components/ui/input';
import { parseISO, isAfter, isBefore, startOfDay, format } from 'date-fns';
import { de } from 'date-fns/locale';

const APPGROUP_ID = '69e53a25bda0ebc6aca25312';
const REPAIR_ENDPOINT = '/claude/build/repair';

type TabKey = 'alle' | 'heute' | 'zukunft' | 'vergangen';

export default function DashboardOverview() {
  const {
    personen, terminbuchung,
    loading, error, fetchAll,
  } = useDashboardData();

  // All hooks before early returns
  const [activeTab, setActiveTab] = useState<TabKey>('alle');
  const [search, setSearch] = useState('');
  const [terminDialog, setTerminDialog] = useState<{ open: boolean; record?: Terminbuchung }>({ open: false });
  const [personDialog, setPersonDialog] = useState<{ open: boolean; record?: Personen }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'termin' | 'person'; id: string } | null>(null);
  const [activeView, setActiveView] = useState<'termine' | 'personen'>('termine');

  const today = startOfDay(new Date());

  const filteredTermine = useMemo(() => {
    let list = [...terminbuchung];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(t => {
        const f = t.fields;
        return (
          (f.interessent_vorname ?? '').toLowerCase().includes(q) ||
          (f.interessent_nachname ?? '').toLowerCase().includes(q) ||
          (f.interessent_email ?? '').toLowerCase().includes(q) ||
          (f.betreff ?? '').toLowerCase().includes(q) ||
          (f.stadt ?? '').toLowerCase().includes(q)
        );
      });
    }
    if (activeTab === 'heute') {
      list = list.filter(t => {
        if (!t.fields.wunschdatum) return false;
        try {
          const d = startOfDay(parseISO(t.fields.wunschdatum));
          return d.getTime() === today.getTime();
        } catch { return false; }
      });
    } else if (activeTab === 'zukunft') {
      list = list.filter(t => {
        if (!t.fields.wunschdatum) return false;
        try {
          const d = startOfDay(parseISO(t.fields.wunschdatum));
          return isAfter(d, today);
        } catch { return false; }
      });
    } else if (activeTab === 'vergangen') {
      list = list.filter(t => {
        if (!t.fields.wunschdatum) return false;
        try {
          const d = startOfDay(parseISO(t.fields.wunschdatum));
          return isBefore(d, today);
        } catch { return false; }
      });
    }
    // Sort by wunschdatum ascending
    list.sort((a, b) => {
      if (!a.fields.wunschdatum && !b.fields.wunschdatum) return 0;
      if (!a.fields.wunschdatum) return 1;
      if (!b.fields.wunschdatum) return -1;
      return a.fields.wunschdatum.localeCompare(b.fields.wunschdatum);
    });
    return list;
  }, [terminbuchung, activeTab, search, today]);

  const filteredPersonen = useMemo(() => {
    if (!search.trim()) return personen;
    const q = search.toLowerCase();
    return personen.filter(p => {
      const f = p.fields;
      return (
        (f.vorname ?? '').toLowerCase().includes(q) ||
        (f.nachname ?? '').toLowerCase().includes(q) ||
        (f.email ?? '').toLowerCase().includes(q) ||
        (f.rolle?.label ?? '').toLowerCase().includes(q)
      );
    });
  }, [personen, search]);

  const stats = useMemo(() => {
    const heute = terminbuchung.filter(t => {
      if (!t.fields.wunschdatum) return false;
      try { return startOfDay(parseISO(t.fields.wunschdatum)).getTime() === today.getTime(); } catch { return false; }
    });
    const zukunft = terminbuchung.filter(t => {
      if (!t.fields.wunschdatum) return false;
      try { return isAfter(startOfDay(parseISO(t.fields.wunschdatum)), today); } catch { return false; }
    });
    return { total: terminbuchung.length, heute: heute.length, zukunft: zukunft.length, personen: personen.length };
  }, [terminbuchung, personen, today]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleTerminSubmit = async (fields: Terminbuchung['fields']) => {
    if (terminDialog.record) {
      await LivingAppsService.updateTerminbuchungEntry(terminDialog.record.record_id, fields);
    } else {
      await LivingAppsService.createTerminbuchungEntry(fields);
    }
    fetchAll();
  };

  const handlePersonSubmit = async (fields: Personen['fields']) => {
    if (personDialog.record) {
      await LivingAppsService.updatePersonenEntry(personDialog.record.record_id, fields);
    } else {
      await LivingAppsService.createPersonenEntry(fields);
    }
    fetchAll();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'termin') {
      await LivingAppsService.deleteTerminbuchungEntry(deleteTarget.id);
    } else {
      await LivingAppsService.deletePersonenEntry(deleteTarget.id);
    }
    fetchAll();
    setDeleteTarget(null);
  };

  const tabCounts: Record<TabKey, number> = {
    alle: terminbuchung.length,
    heute: stats.heute,
    zukunft: stats.zukunft,
    vergangen: terminbuchung.length - stats.heute - stats.zukunft,
  };

  return (
    <div className="space-y-6">
      {/* KPI-Übersicht */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Termine gesamt"
          value={String(stats.total)}
          description="Alle Buchungen"
          icon={<IconCalendarEvent size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Heute"
          value={String(stats.heute)}
          description="Termine heute"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Bevorstehend"
          value={String(stats.zukunft)}
          description="Zukünftige Termine"
          icon={<IconClock size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Personen"
          value={String(stats.personen)}
          description="Im Verzeichnis"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* View Toggle + Search + Add */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex rounded-xl border bg-muted/40 p-1 gap-1 shrink-0">
          <button
            onClick={() => { setActiveView('termine'); setSearch(''); }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeView === 'termine' ? 'bg-white shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <span className="flex items-center gap-1.5"><IconCalendar size={15} className="shrink-0" />Termine</span>
          </button>
          <button
            onClick={() => { setActiveView('personen'); setSearch(''); }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeView === 'personen' ? 'bg-white shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <span className="flex items-center gap-1.5"><IconUsers size={15} className="shrink-0" />Personen</span>
          </button>
        </div>

        <div className="relative flex-1 min-w-0">
          <IconSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
          <Input
            placeholder={activeView === 'termine' ? 'Name, E-Mail, Betreff, Stadt…' : 'Name, E-Mail, Rolle…'}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        <Button
          size="sm"
          className="shrink-0"
          onClick={() => activeView === 'termine'
            ? setTerminDialog({ open: true })
            : setPersonDialog({ open: true })
          }
        >
          <IconPlus size={15} className="mr-1.5 shrink-0" />
          {activeView === 'termine' ? 'Termin buchen' : 'Person anlegen'}
        </Button>
      </div>

      {/* Termine-Tab-Filter */}
      {activeView === 'termine' && (
        <div className="flex gap-2 flex-wrap">
          {(['alle', 'heute', 'zukunft', 'vergangen'] as TabKey[]).map(tab => {
            const labels: Record<TabKey, string> = { alle: 'Alle', heute: 'Heute', zukunft: 'Bevorstehend', vergangen: 'Vergangen' };
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border ${
                  activeTab === tab
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:bg-muted/50'
                }`}
              >
                {labels[tab]}
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${activeTab === tab ? 'bg-white/20 text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  {tabCounts[tab]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Hauptinhalt */}
      {activeView === 'termine' ? (
        <div className="rounded-[24px] bg-card shadow-sm border overflow-hidden">
          {filteredTermine.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-center px-4">
              <IconCalendarEvent size={48} className="text-muted-foreground" stroke={1.5} />
              <div>
                <p className="font-semibold text-foreground">Keine Termine gefunden</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {search ? 'Versuche einen anderen Suchbegriff.' : 'Buche deinen ersten Termin.'}
                </p>
              </div>
              {!search && (
                <Button size="sm" onClick={() => setTerminDialog({ open: true })}>
                  <IconPlus size={14} className="mr-1" />Termin buchen
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredTermine.map(termin => {
                const f = termin.fields;
                const name = [f.interessent_vorname, f.interessent_nachname].filter(Boolean).join(' ') || '—';
                const dateStr = f.wunschdatum ? (() => {
                  try {
                    const d = parseISO(f.wunschdatum);
                    return format(d, 'EEE, dd. MMM yyyy – HH:mm', { locale: de });
                  } catch { return formatDate(f.wunschdatum); }
                })() : '—';
                const adresse = [f.strasse, f.hausnummer, f.plz, f.stadt].filter(Boolean).join(' ') || null;
                const isHeute = f.wunschdatum ? (() => {
                  try { return startOfDay(parseISO(f.wunschdatum)).getTime() === today.getTime(); } catch { return false; }
                })() : false;
                const isVergangen = f.wunschdatum ? (() => {
                  try { return isBefore(startOfDay(parseISO(f.wunschdatum)), today); } catch { return false; }
                })() : false;

                return (
                  <div key={termin.record_id} className="flex items-start gap-4 px-5 py-4 hover:bg-muted/30 transition-colors group">
                    {/* Datum-Badge */}
                    <div className={`shrink-0 flex flex-col items-center justify-center w-14 h-14 rounded-2xl text-center ${
                      isHeute ? 'bg-primary text-primary-foreground' :
                      isVergangen ? 'bg-muted text-muted-foreground' :
                      'bg-primary/10 text-primary'
                    }`}>
                      {f.wunschdatum ? (() => {
                        try {
                          const d = parseISO(f.wunschdatum);
                          return (
                            <>
                              <span className="text-xs font-medium leading-tight">{format(d, 'MMM', { locale: de })}</span>
                              <span className="text-xl font-bold leading-tight">{format(d, 'd')}</span>
                            </>
                          );
                        } catch { return <IconCalendar size={20} />; }
                      })() : <IconCalendar size={20} />}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground truncate">{name}</span>
                        {isHeute && <Badge className="bg-primary/10 text-primary border-0 text-xs">Heute</Badge>}
                        {isVergangen && <Badge variant="secondary" className="text-xs">Vergangen</Badge>}
                        {f.dauer && <Badge variant="outline" className="text-xs">{f.dauer.label}</Badge>}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5">
                        <span className="flex items-center gap-1 text-sm text-muted-foreground">
                          <IconClock size={13} className="shrink-0" />
                          <span className="truncate">{dateStr}</span>
                        </span>
                        {f.betreff && (
                          <span className="flex items-center gap-1 text-sm text-muted-foreground">
                            <IconChevronRight size={13} className="shrink-0" />
                            <span className="truncate">{f.betreff}</span>
                          </span>
                        )}
                        {adresse && (
                          <span className="flex items-center gap-1 text-sm text-muted-foreground">
                            <IconMapPin size={13} className="shrink-0" />
                            <span className="truncate">{adresse}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                        {f.interessent_email && (
                          <a href={`mailto:${f.interessent_email}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
                            <IconMail size={12} className="shrink-0" /><span className="truncate">{f.interessent_email}</span>
                          </a>
                        )}
                        {f.interessent_telefon && (
                          <a href={`tel:${f.interessent_telefon}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
                            <IconPhone size={12} className="shrink-0" /><span>{f.interessent_telefon}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Aktionen */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setTerminDialog({ open: true, record: termin })}
                      >
                        <IconPencil size={15} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget({ type: 'termin', id: termin.record_id })}
                      >
                        <IconTrash size={15} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Personen-View */
        <div className="rounded-[24px] bg-card shadow-sm border overflow-hidden">
          {filteredPersonen.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-center px-4">
              <IconUser size={48} className="text-muted-foreground" stroke={1.5} />
              <div>
                <p className="font-semibold text-foreground">Keine Personen gefunden</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {search ? 'Versuche einen anderen Suchbegriff.' : 'Lege die erste Person an.'}
                </p>
              </div>
              {!search && (
                <Button size="sm" onClick={() => setPersonDialog({ open: true })}>
                  <IconPlus size={14} className="mr-1" />Person anlegen
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredPersonen.map(person => {
                const f = person.fields;
                const name = [f.vorname, f.nachname].filter(Boolean).join(' ') || '—';
                return (
                  <div key={person.record_id} className="flex items-center gap-4 px-5 py-4 hover:bg-muted/30 transition-colors">
                    {/* Avatar */}
                    <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="text-sm font-bold text-primary">
                        {(f.vorname?.[0] ?? '') + (f.nachname?.[0] ?? '') || <IconUser size={16} />}
                      </span>
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground truncate">{name}</span>
                        {f.rolle && (
                          <Badge variant="outline" className="text-xs flex items-center gap-1">
                            <IconBriefcase size={11} className="shrink-0" />
                            {f.rolle.label}
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1">
                        {f.email && (
                          <a href={`mailto:${f.email}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
                            <IconMail size={12} className="shrink-0" /><span className="truncate">{f.email}</span>
                          </a>
                        )}
                        {f.telefon && (
                          <a href={`tel:${f.telefon}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
                            <IconPhone size={12} className="shrink-0" /><span>{f.telefon}</span>
                          </a>
                        )}
                      </div>
                      {f.notizen && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{f.notizen}</p>
                      )}
                    </div>

                    {/* Aktionen */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setPersonDialog({ open: true, record: person })}
                      >
                        <IconPencil size={15} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget({ type: 'person', id: person.record_id })}
                      >
                        <IconTrash size={15} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Dialoge */}
      <TerminbuchungDialog
        open={terminDialog.open}
        onClose={() => setTerminDialog({ open: false })}
        onSubmit={handleTerminSubmit}
        defaultValues={terminDialog.record?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Terminbuchung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Terminbuchung']}
      />

      <PersonenDialog
        open={personDialog.open}
        onClose={() => setPersonDialog({ open: false })}
        onSubmit={handlePersonSubmit}
        defaultValues={personDialog.record?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Personen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Personen']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget?.type === 'termin' ? 'Termin löschen' : 'Person löschen'}
        description="Dieser Eintrag wird unwiderruflich gelöscht. Fortfahren?"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-9 w-40 rounded-xl" />
        <Skeleton className="h-9 flex-1 rounded-xl" />
        <Skeleton className="h-9 w-36 rounded-xl" />
      </div>
      <Skeleton className="h-80 rounded-3xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte lade die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktiere den Support.</p>}
    </div>
  );
}

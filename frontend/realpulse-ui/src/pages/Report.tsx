import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { useReportIncident } from '../hooks/useData';
import { useToast } from '../components/ui/Toast';
import { CITIES, CITY_CENTER, SEVERITY_COLOR, TYPE_ICON, TYPE_LABEL } from '../lib/utils';
import type { IncidentType, Severity } from '../lib/types';
import { SeverityBadge } from '../components/ui/Badges';

const TYPES: IncidentType[] = ['FIRE', 'FLOOD', 'ACCIDENT', 'POWER_OUTAGE', 'CRIME', 'OTHER'];
const SEVERITIES: Severity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const pickerIcon = L.divIcon({
  className: 'realpulse-marker',
  html: `<div class="h-4 w-4 rounded-full bg-[#00F5FF]" style="box-shadow:0 0 12px #00F5FF"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function LocationPicker({
  position,
  onPick,
}: {
  position: [number, number] | null;
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click: (e) => onPick(e.latlng.lat, e.latlng.lng),
  });
  return position ? <Marker position={position} icon={pickerIcon} /> : null;
}

export default function Report() {
  const navigate = useNavigate();
  const toast = useToast();
  const report = useReportIncident();

  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [type, setType] = useState<IncidentType | null>(null);
  const [severity, setSeverity] = useState<Severity>('MEDIUM');
  const [city, setCity] = useState<string>('Mumbai');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pos, setPos] = useState<[number, number] | null>(CITY_CENTER['Mumbai']);

  const canNext = step === 0 ? !!type : step === 1 ? !!title && !!pos : true;

  const submit = async () => {
    if (!type || !pos) return;
    try {
      await report.mutateAsync({
        title,
        type,
        severity,
        city,
        latitude: pos[0],
        longitude: pos[1],
        description: description || `${TYPE_LABEL[type]} reported in ${city}`,
      });
      setDone(true);
      toast.push('success', 'Incident reported — dispatching to the grid.');
      window.setTimeout(() => navigate('/feed'), 2400);
    } catch {
      toast.push('error', 'Failed to submit incident. Please try again.');
    }
  };

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5">
        <div className="relative text-center">
          {Array.from({ length: 24 }).map((_, i) => (
            <motion.span
              key={i}
              className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full"
              style={{ background: i % 2 ? '#00F5FF' : '#FF9500' }}
              initial={{ x: 0, y: 0, opacity: 1 }}
              animate={{
                x: Math.cos((i / 24) * Math.PI * 2) * 220,
                y: Math.sin((i / 24) * Math.PI * 2) * 220,
                opacity: 0,
              }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
            />
          ))}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 16 }}
            className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-accent-green/15 shadow-[0_0_30px_rgba(34,255,167,0.4)]"
          >
            <Check size={40} className="text-accent-green" />
          </motion.div>
          <h2 className="font-display text-3xl font-bold">Report Dispatched</h2>
          <p className="mt-2 font-mono text-sm text-text-muted">Routing you to the live feed…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pb-16 pt-24">
      <h1 className="mb-1 font-display text-3xl font-bold">Report an Incident</h1>
      <p className="mb-6 font-mono text-xs uppercase tracking-wider text-text-muted">
        Step {step + 1} of 3
      </p>

      {/* progress */}
      <div className="mb-8 h-1 w-full overflow-hidden rounded-full bg-white/5">
        <motion.div
          className="h-full bg-accent-cyan shadow-glow-cyan"
          animate={{ width: `${((step + 1) / 3) * 100}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>

      <div className="relative min-h-[360px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ x: 300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -300, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            {step === 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {TYPES.map((t) => {
                  const Icon = TYPE_ICON[t];
                  const active = type === t;
                  return (
                    <motion.button
                      key={t}
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setType(t)}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-5 transition-colors ${
                        active
                          ? 'border-accent-cyan bg-accent-cyan/10 shadow-glow-cyan'
                          : 'border-border bg-bg-card hover:border-accent-cyan/50'
                      }`}
                    >
                      <Icon size={26} className={active ? 'text-accent-cyan' : 'text-text-muted'} />
                      <span className="font-mono text-xs uppercase tracking-wider">
                        {TYPE_LABEL[t]}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <Field label="Title">
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Flooding on Marine Drive"
                    className="input"
                  />
                </Field>

                <Field label="City">
                  <div className="flex gap-2">
                    {CITIES.map((c) => (
                      <button
                        key={c}
                        onClick={() => {
                          setCity(c);
                          setPos(CITY_CENTER[c]);
                        }}
                        className={`rounded-lg px-3 py-1.5 font-mono text-xs uppercase tracking-wider ${
                          city === c
                            ? 'bg-accent-cyan text-bg-primary'
                            : 'border border-border text-text-muted'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Location · click the map to drop a pin">
                  <div className="h-52 overflow-hidden rounded-xl border border-border">
                    <MapContainer
                      key={city}
                      center={pos ?? CITY_CENTER[city]}
                      zoom={12}
                      className="h-full w-full"
                    >
                      <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
                      <LocationPicker position={pos} onPick={(lat, lng) => setPos([lat, lng])} />
                    </MapContainer>
                  </div>
                  {pos && (
                    <p className="mt-1.5 flex items-center gap-1 font-mono text-[11px] text-text-muted">
                      <MapPin size={12} className="text-accent-cyan" />
                      {pos[0].toFixed(4)}, {pos[1].toFixed(4)}
                    </p>
                  )}
                </Field>

                <Field label="Severity">
                  <div className="flex gap-2">
                    {SEVERITIES.map((s) => (
                      <button
                        key={s}
                        onClick={() => setSeverity(s)}
                        className="rounded-lg border px-3 py-1.5 font-mono text-xs uppercase tracking-wider"
                        style={{
                          borderColor: severity === s ? SEVERITY_COLOR[s] : 'rgba(0,245,255,0.12)',
                          color: severity === s ? SEVERITY_COLOR[s] : '#6B7A99',
                          background: severity === s ? `${SEVERITY_COLOR[s]}14` : 'transparent',
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Description">
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    placeholder="What's happening on the ground?"
                    className="input resize-none"
                  />
                </Field>
              </div>
            )}

            {step === 2 && type && (
              <div className="rounded-2xl border border-border bg-bg-card p-6">
                <h3 className="mb-4 font-display text-xl font-semibold">Review & Submit</h3>
                <dl className="space-y-3 font-mono text-sm">
                  <Summary label="Title" value={title || '—'} />
                  <Summary label="Type" value={TYPE_LABEL[type]} />
                  <div className="flex items-center justify-between">
                    <dt className="text-text-muted">Severity</dt>
                    <dd>
                      <SeverityBadge severity={severity} />
                    </dd>
                  </div>
                  <Summary label="City" value={city} />
                  <Summary
                    label="Coordinates"
                    value={pos ? `${pos[0].toFixed(4)}, ${pos[1].toFixed(4)}` : '—'}
                  />
                  <Summary label="Description" value={description || '—'} />
                </dl>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* nav buttons */}
      <div className="mt-8 flex items-center justify-between">
        <button
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className="flex items-center gap-1 rounded-lg border border-border px-4 py-2 font-mono text-xs uppercase tracking-wider text-text-muted disabled:opacity-30"
        >
          <ChevronLeft size={15} /> Back
        </button>
        {step < 2 ? (
          <button
            onClick={() => setStep((s) => s + 1)}
            disabled={!canNext}
            className="flex items-center gap-1 rounded-lg bg-accent-cyan px-5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-bg-primary shadow-glow-cyan disabled:opacity-40"
          >
            Next <ChevronRight size={15} />
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={report.isPending}
            className="flex items-center gap-1 rounded-lg bg-accent-amber px-6 py-2 font-mono text-xs font-bold uppercase tracking-wider text-bg-primary shadow-glow-amber disabled:opacity-50"
          >
            {report.isPending ? 'Dispatching…' : 'Submit Report'}
          </button>
        )}
      </div>

      <style>{`.input{width:100%;border-radius:0.5rem;border:1px solid var(--border);background:var(--bg-secondary);padding:0.6rem 0.8rem;color:var(--text-primary);font-family:'JetBrains Mono',monospace;font-size:0.85rem;outline:none}.input:focus{border-color:var(--accent-cyan);box-shadow:var(--glow-cyan)}`}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-widest text-text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-text-muted">{label}</dt>
      <dd className="max-w-[60%] text-right text-text-primary">{value}</dd>
    </div>
  );
}

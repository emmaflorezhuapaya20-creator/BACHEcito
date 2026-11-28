import React, { useMemo, useState } from 'react';
import { Check, HeartHandshake, MapPin, Search, User } from 'lucide-react';
import {
  DAMAGE_META,
  REPORT_STAGE_STEPS,
  SORTED_DISTRICT_NAMES,
  calculateEstimatedRepairCost,
  formatDateTime,
  formatMoney,
  getReportStageIndex,
} from '../data/limaDistricts';
import type { AppView, CivicReport, DonationRecord, UserProfile } from '../types/bache';

interface DonationsViewProps {
  profile: UserProfile;
  reports: CivicReport[];
  allDonationsTotal: number;
  myDonations: DonationRecord[];
  registeredUsers: number;
  highlightedReportId: string | null;
  initialSearch?: string;
  onDonateClick: (report: CivicReport) => void;
  onNavigate: (view: AppView) => void;
}

export function DonationsView({
  profile,
  reports,
  allDonationsTotal,
  myDonations,
  registeredUsers,
  highlightedReportId,
  initialSearch = '',
  onDonateClick,
  onNavigate,
}: DonationsViewProps) {
  const [search, setSearch] = useState(initialSearch);
  const [zone, setZone] = useState<'all' | 'mine' | string>('all');
  const [avenue, setAvenue] = useState('all');
  const [kind, setKind] = useState('all');
  const [sortBy, setSortBy] = useState<'recent' | 'needed' | 'raised'>('recent');

  const realReports = useMemo(() => reports.filter((r) => !r.demo), [reports]);

  const zoneMatches = (r: CivicReport) =>
    zone === 'all' ? true : zone === 'mine' ? r.district === profile.district : r.district === zone;

  const availableAvenues = useMemo(() => {
    const list = Array.from(new Set(realReports.filter(zoneMatches).map((r) => r.street)));
    return list.sort((a, b) => a.localeCompare(b, 'es'));
  }, [realReports, zone, profile.district]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = realReports.filter((r) => {
      if (!zoneMatches(r)) return false;
      if (avenue !== 'all' && r.street !== avenue) return false;
      if (kind !== 'all' && r.type !== kind) return false;
      if (!q) return true;
      return [r.street, r.id, r.district, r.type, r.description, r.reporter].some((field) =>
        String(field || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'needed') return b.goal - b.raised - (a.goal - a.raised);
      if (sortBy === 'raised') return b.raised / b.goal - a.raised / a.goal;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [realReports, search, zone, avenue, kind, sortBy, profile.district]);

  const featured =
    realReports.find((r) => r.district === profile.district && r.status !== 'Resuelto') ||
    realReports.find((r) => r.status !== 'Resuelto');

  const solvedCount = realReports.filter((r) => r.status === 'Resuelto').length;
  const myTotal = myDonations.reduce((acc, d) => acc + d.amount, 0);

  return (
    <div className="grid lg:grid-cols-[1.6fr_0.68fr] gap-6 items-start">
      <div className="space-y-5">
        {/* Hero */}
        <section className="rounded-2xl bg-gradient-to-br from-[#1B2432] to-[#111722] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 border border-[#2A3546]">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#FFCC05]">
              FINANCIAMIENTO CIUDADANO
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 leading-tight">
              Donaciones para reparar tu ciudad
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-lg leading-relaxed">
              Cada daño reportado cuenta con su foto, testimonio del vecino, presupuesto estimado
              según tamaño, tipo, distrito y distancia, y seguimiento hasta quedar reparado.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('bachecito')}
                className="rounded-xl border border-white/25 hover:bg-white/10 text-white text-xs font-semibold px-4 py-2 transition-colors cursor-pointer"
              >
                Conocer a BACHECITO
              </button>
            </div>
          </div>
          <img
            src="/assets/aistudio/file_000000001194820ea599b8c2a1f8d84e_ba9e2c94.png"
            alt="BACHECITO verificando campañas de reparación"
            className="w-40 h-32 sm:w-52 sm:h-40 object-contain shrink-0 drop-shadow-[0_14px_24px_rgba(0,0,0,0.5)]"
          />
        </section>

        {/* Summary KPIs */}
        <div className="grid grid-cols-3 gap-3.5">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {formatMoney(allDonationsTotal)}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Total aportado</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {solvedCount}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Reparaciones listas</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {registeredUsers}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Ciudadanos activos</div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <label className="block text-[11px] font-bold text-slate-600 lg:col-span-2">
            Buscar avenida, código o vecino
            <div className="relative mt-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                value={search}
                onChange={(ev) => setSearch(ev.target.value)}
                placeholder="Ej.: Benavides, BCH-..."
                className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-2 text-xs text-[#111722] focus:border-[#FFCC05] focus:outline-none"
              />
            </div>
          </label>

          <label className="block text-[11px] font-bold text-slate-600">
            Distrito
            <select
              value={zone}
              onChange={(ev) => {
                setZone(ev.target.value);
                setAvenue('all');
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs text-[#111722] bg-white focus:border-[#FFCC05] focus:outline-none"
            >
              <option value="all">Todos</option>
              <option value="mine">Mi distrito ({profile.district})</option>
              {SORTED_DISTRICT_NAMES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-[11px] font-bold text-slate-600">
            Tipo de daño
            <select
              value={kind}
              onChange={(ev) => setKind(ev.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs text-[#111722] bg-white focus:border-[#FFCC05] focus:outline-none"
            >
              <option value="all">Todos</option>
              <option value="bache">Baches</option>
              <option value="ciclovia">Ciclovías</option>
              <option value="rampa">Rampas</option>
              <option value="vereda">Veredas</option>
            </select>
          </label>

          <label className="block text-[11px] font-bold text-slate-600">
            Ordenar por
            <select
              value={sortBy}
              onChange={(ev) => setSortBy(ev.target.value as 'recent' | 'needed' | 'raised')}
              className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs text-[#111722] bg-white focus:border-[#FFCC05] focus:outline-none"
            >
              <option value="recent">Más recientes</option>
              <option value="needed">Mayor monto faltante</option>
              <option value="raised">Mayor avance</option>
            </select>
          </label>

          {availableAvenues.length > 1 && (
            <label className="block text-[11px] font-bold text-slate-600 sm:col-span-2 lg:col-span-5">
              Avenida específica
              <select
                value={avenue}
                onChange={(ev) => setAvenue(ev.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs text-[#111722] bg-white focus:border-[#FFCC05] focus:outline-none"
              >
                <option value="all">Todas las avenidas ({availableAvenues.length})</option>
                {availableAvenues.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Reports Screens ("Pantallitas") */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <h3 className="text-base font-bold text-[#111722]">
              {realReports.length === 0
                ? 'Aún no hay baches o daños registrados por usuarios'
                : 'No hay reportes que coincidan con los filtros'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {realReports.length === 0
                ? 'Cuando un ciudadano registre un daño en la vía pública, aparecerá aquí su pantallita con foto, costo estimado en soles y barra de progreso.'
                : 'Prueba limpiando la búsqueda o explorando todos los distritos de Lima.'}
            </p>
            <button
              type="button"
              onClick={() => {
                if (realReports.length === 0) {
                  onNavigate('reportar');
                } else {
                  setSearch('');
                  setZone('all');
                  setAvenue('all');
                  setKind('all');
                }
              }}
              className="mt-4 rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] text-[#111722] font-bold text-xs px-4 py-2.5 transition-colors cursor-pointer"
            >
              {realReports.length === 0 ? 'Reportar un daño' : 'Mostrar todos los reportes'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((r) => {
              const approxCost =
                r.goal > 0
                  ? r.goal
                  : calculateEstimatedRepairCost({
                      type: r.type,
                      size: r.size || 'Mediano',
                      district: r.district,
                      distanceKm: r.distanceKm ?? 5,
                    });
              const pct = Math.min(100, Math.round((r.raised / approxCost) * 100));
              const isSolved = r.status === 'Resuelto';
              const isFull = r.raised >= approxCost;
              const isHighlighted = highlightedReportId === r.id;
              const activeStage = getReportStageIndex(r.status, r.raised, approxCost);

              return (
                <article
                  key={r.id}
                  id={`don-${r.id}`}
                  className={`bg-white rounded-2xl border overflow-hidden transition-all shadow-xs ${
                    isHighlighted
                      ? 'border-[#FFCC05] ring-2 ring-[#FFCC05]/70'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="grid md:grid-cols-[240px_1fr]">
                    {/* Damage Image */}
                    <div className="relative h-52 md:h-full min-h-[210px] bg-slate-100">
                      <img
                        src={r.photo}
                        alt={`Evidencia de ${DAMAGE_META[r.type].label} en ${r.street}`}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div
                        className="absolute top-3 left-3 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-xs"
                        style={{ backgroundColor: DAMAGE_META[r.type].color }}
                      >
                        {DAMAGE_META[r.type].short} · {r.size || 'Mediano'}
                      </div>
                      {r.robotCode && (
                        <div className="absolute bottom-2.5 left-2.5 bg-[#111722]/85 text-[#FFCC05] text-[10px] font-mono font-bold px-2 py-0.5 rounded-md">
                          {r.robotCode}
                        </div>
                      )}
                    </div>

                    {/* Pantallita Content */}
                    <div className="p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 text-[11px] font-mono font-bold text-slate-500">
                              <span>{r.id}</span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-slate-700 font-sans">
                                <MapPin className="w-3 h-3 text-amber-600" />
                                {r.district} ({(r.distanceKm ?? 4.5).toFixed(1)} km)
                              </span>
                            </div>
                            <h3 className="text-lg font-extrabold text-[#111722] mt-0.5">
                              {r.street}
                            </h3>
                          </div>

                          {/* Approximate Repair Price in Soles */}
                          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-right shrink-0">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                              Costo aprox. reparación
                            </div>
                            <div className="text-lg font-extrabold font-mono tabular-nums text-[#111722]">
                              {formatMoney(approxCost)}
                            </div>
                          </div>
                        </div>

                        {/* Brief Testimonial Description */}
                        <p className="text-xs sm:text-sm text-slate-700 mt-2.5 leading-relaxed bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2.5">
                          “{r.description}”
                        </p>

                        {/* Reporter Name & Cost Breakdown */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            Reportado por <strong className="text-[#111722]">{r.reporter}</strong> ·{' '}
                            {formatDateTime(r.createdAtMs)}
                          </span>
                          <span className="font-mono text-slate-500">
                            {DAMAGE_META[r.type].short} · Tamaño {r.size || 'Mediano'} · {r.district}
                          </span>
                        </div>
                      </div>

                      {/* 4-Stage Progress Bar + Donate Button Beside It */}
                      <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="flex-1 space-y-2.5">
                          {/* 4 stages: Registrado -> Verificación -> Recaudación -> Reparado */}
                          <div className="grid grid-cols-4 gap-1.5">
                            {REPORT_STAGE_STEPS.map((stageLabel, idx) => {
                              const completed = idx < activeStage || (idx === 3 && isSolved);
                              const current = idx === activeStage && !isSolved;
                              return (
                                <div key={stageLabel} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full transition-colors ${
                                      completed
                                        ? 'bg-emerald-600'
                                        : current
                                          ? 'bg-[#FFCC05]'
                                          : 'bg-slate-200'
                                    }`}
                                  />
                                  <div className="flex items-center gap-1 text-[10px] font-bold leading-none">
                                    {completed && (
                                      <Check className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                                    )}
                                    <span
                                      className={
                                        completed
                                          ? 'text-emerald-700'
                                          : current
                                            ? 'text-[#111722]'
                                            : 'text-slate-400'
                                      }
                                    >
                                      {stageLabel}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Monetary progress */}
                          <div>
                            <div className="flex items-baseline justify-between text-[11px] mb-1">
                              <strong className="font-mono tabular-nums text-[#111722]">
                                {formatMoney(r.raised)} recaudados ({pct}%)
                              </strong>
                              <span className="font-mono tabular-nums text-slate-500">
                                Meta {formatMoney(approxCost)}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isSolved ? 'bg-emerald-600' : 'bg-[#FFCC05]'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isSolved || isFull}
                          onClick={() => onDonateClick(r)}
                          className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] disabled:bg-slate-100 disabled:text-slate-400 text-[#111722] font-extrabold text-xs px-5 py-3.5 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-xs"
                        >
                          <HeartHandshake className="w-4 h-4" />
                          {isSolved ? 'Reparado' : isFull ? 'Meta completa' : 'Donar'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Sidebar */}
      <aside className="space-y-5">
        {featured && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
              CAMPAÑA DESTACADA
            </div>
            <h2 className="text-lg font-bold text-[#111722] mt-0.5">{featured.street}</h2>
            <img
              src={featured.photo}
              alt={featured.street}
              className="w-full h-36 object-cover rounded-xl mt-3 border border-slate-100"
            />
            <p className="text-xs text-slate-600 mt-3 leading-relaxed">
              {featured.district} · {featured.description}
            </p>
            <div className="mt-3.5 flex items-baseline justify-between text-xs font-mono tabular-nums">
              <span className="font-bold text-[#111722]">
                {formatMoney(featured.raised)}
              </span>
              <span className="text-slate-500">Meta {formatMoney(featured.goal)}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden mt-1.5">
              <div
                className="h-full bg-[#FFCC05] rounded-full"
                style={{
                  width: `${Math.min(100, Math.round((featured.raised / featured.goal) * 100))}%`,
                }}
              />
            </div>
            <button
              type="button"
              disabled={featured.raised >= featured.goal}
              onClick={() => onDonateClick(featured)}
              className="mt-4 w-full rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] disabled:bg-slate-100 disabled:text-slate-400 text-[#111722] font-bold py-2.5 text-xs transition-colors cursor-pointer"
            >
              Donar a este reporte
            </button>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-bold text-[#111722]">Tu impacto en la ciudad</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Resumen personal de tus aportes registrados en BACHE.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <div className="text-lg font-extrabold font-mono tabular-nums text-[#111722]">
                {myDonations.length}
              </div>
              <div className="text-[11px] text-slate-500">Aportes hechos</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <div className="text-lg font-extrabold font-mono tabular-nums text-[#111722]">
                {formatMoney(myTotal)}
              </div>
              <div className="text-[11px] text-slate-500">Total aportado</div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

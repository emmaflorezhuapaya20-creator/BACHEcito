import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  MapPin,
  Plus,
  Users,
} from 'lucide-react';
import { Bachecito3DViewer } from '../components/Bachecito3DViewer';
import { ReportsGoogleMap } from '../components/BacheMaps';
import {
  DAMAGE_META,
  LIMA_CENTER,
  SORTED_DISTRICT_NAMES,
  centerOfDistrict,
} from '../data/limaDistricts';
import type { AppView, CivicReport, UserProfile } from '../types/bache';

interface HomeViewProps {
  profile: UserProfile;
  reports: CivicReport[];
  registeredUsers: number;
  onNavigate: (view: AppView) => void;
  onInspectReport: (reportId: string) => void;
}

const BACHECITO_MESSAGES = [
  'Explora las calles con daños reportados por ciudadanos y descubre cómo ayudar.',
  'Cuando registras un daño, trazo la ruta desde nuestras instalaciones hasta tu dirección.',
  'A los 3 minutos enviamos un correo a tu Gmail con el video en vivo de mi cámara.',
];

export function HomeView({
  profile,
  reports,
  registeredUsers,
  onNavigate,
  onInspectReport,
}: HomeViewProps) {
  const [districtFilter, setDistrictFilter] = useState<'all' | 'mine' | string>('all');
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMsgIdx((prev) => (prev + 1) % BACHECITO_MESSAGES.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, []);

  // Solo mostrar daños reales registrados por usuarios en el ecosistema
  const realReports = reports.filter((r) => !r.demo);
  const solvedCount = realReports.filter((r) => r.status === 'Resuelto').length;
  const activeDistrictsCount = new Set(realReports.map((r) => r.district)).size;

  const filteredReports =
    districtFilter === 'all'
      ? realReports
      : districtFilter === 'mine'
        ? realReports.filter((r) => r.district === profile.district)
        : realReports.filter((r) => r.district === districtFilter);

  const mapCenter =
    districtFilter === 'all'
      ? LIMA_CENTER
      : districtFilter === 'mine'
        ? centerOfDistrict(profile.district)
        : centerOfDistrict(districtFilter);

  const mapZoom = districtFilter === 'all' ? 12 : 13;

  const googleMapsExternalUrl = `https://www.google.com/maps/search/?api=1&query=${mapCenter.lat},${mapCenter.lng}`;

  return (
    <div className="space-y-6">
      {/* Feature Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white grid lg:grid-cols-[0.45fr_0.55fr] w-full">
        <div className="p-6 sm:p-9 flex flex-col justify-center">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700">
            BACHE · Lima Metropolitana
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-[#111722] leading-[1.08] mt-2">
            Tu aporte protege la{' '}
            <span className="bg-[#FFCC05]/45 pl-[7px] pr-[6px] pt-0 rounded-md">ciudad</span>
          </h1>
          <p className="text-slate-600 text-sm sm:text-base mt-3 max-w-xl leading-relaxed">
            Reporta baches, ciclovías rotas, rampas y veredas dañadas en tu distrito.
            Cada punto geolocalizado aparece en el mapa y activa la verificación de BACHECITO.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('reportar')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] text-[#111722] font-bold py-2.5 px-5 text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Reportar un daño
            </button>
            <button
              type="button"
              onClick={() => onNavigate('donaciones')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#111722] font-semibold py-2.5 px-4 text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Explorar campañas
            </button>
          </div>
        </div>
        <div className="relative min-h-[250px] sm:min-h-[300px] lg:min-h-[330px] bg-white">
          <img
            src="/assets/bache/hero-bachecito-crop.jpg"
            alt="BACHECITO verificando daño vial en Av. Abancay, Lima Metropolitana"
            className="w-full h-full object-cover object-center opacity-100 border-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white via-transparent to-transparent lg:bg-gradient-to-r lg:from-white lg:from-0% lg:via-white/35 lg:via-10% lg:to-transparent lg:to-28%" />
        </div>
      </section>

      {/* ODS 11 KPI Strip (Live Firestore counts) */}
      <section
        aria-label="Indicadores del ecosistema BACHE"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5"
      >
        <div className="bg-[#111722] text-white rounded-xl p-4 border border-[#1B2432] flex flex-col justify-between">
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#FFCC05]">
            Meta Global
          </div>
          <div className="mt-2">
            <div className="text-2xl font-extrabold font-display tracking-tight">ODS 11</div>
            <div className="text-xs text-slate-300 mt-0.5">Ciudades sostenibles</div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {realReports.length}
            </div>
            <div className="text-xs font-medium text-slate-500">Daños registrados</div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {solvedCount}
            </div>
            <div className="text-xs font-medium text-slate-500">Reparados</div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {registeredUsers}
            </div>
            <div className="text-xs font-medium text-slate-500">Ciudadanos</div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center gap-3.5 col-span-2 sm:col-span-1">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {activeDistrictsCount}
            </div>
            <div className="text-xs font-medium text-slate-500">Distritos activos</div>
          </div>
        </div>
      </section>

      {/* Main Map + BACHECITO Sidebar */}
      <section className="grid lg:grid-cols-[1.65fr_0.95fr] gap-5 items-start">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-[#111722]">
                Mapa de reportes — Lima Metropolitana
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cada punto de color señala la dirección exacta donde un ciudadano registró un daño según la leyenda inferior.
              </p>
            </div>
            <select
              aria-label="Filtrar mapa por distrito"
              value={districtFilter}
              onChange={(ev) => setDistrictFilter(ev.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#111722] focus:border-[#FFCC05] focus:outline-none shrink-0"
            >
              <option value="all">Toda Lima Metropolitana ({realReports.length})</option>
              <option value="mine">Mi distrito ({profile.district})</option>
              {SORTED_DISTRICT_NAMES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <ReportsGoogleMap
            reports={filteredReports}
            center={mapCenter}
            zoom={mapZoom}
            heightClass="h-[430px]"
            onDonateClick={onInspectReport}
          />

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-600 font-medium">
              {Object.entries(DAMAGE_META).map(([key, item]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 h-3 rounded-full inline-block border border-black/10"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.short}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full inline-block bg-[#16A34A] border border-black/10" />
                Resuelto
              </span>
            </div>

            <a
              href={googleMapsExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-[#111722] underline underline-offset-2"
            >
              Abrir zona en Google Maps
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <aside className="space-y-5">
          {/* BACHECITO Showcase */}
          <div className="rounded-2xl bg-gradient-to-br from-[#1B2432] to-[#111722] border border-[#2A3546] text-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#FFCC05]">
                  Dron verificador · BACHE
                </div>
                <h2 className="text-xl font-bold mt-1">BACHECITO</h2>
              </div>
              <MapPin className="w-5 h-5 text-[#FFCC05]" />
            </div>

            <div className="my-4">
              <Bachecito3DViewer />
            </div>

            <div
              className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-3 text-xs text-slate-100 leading-relaxed min-h-[58px]"
              aria-live="polite"
            >
              {BACHECITO_MESSAGES[msgIdx]}
            </div>

            <div className="flex items-center justify-center gap-2 my-3">
              {BACHECITO_MESSAGES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Mensaje ${idx + 1} de BACHECITO`}
                  onClick={() => setMsgIdx(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    msgIdx === idx ? 'w-6 bg-[#FFCC05]' : 'w-2 bg-white/30 hover:bg-white/50'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('bachecito')}
              className="w-full rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] text-[#111722] font-bold py-2.5 text-xs transition-colors cursor-pointer"
            >
              Conocer flota BACHECITO →
            </button>
          </div>

          {/* Priority Reports Quick List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#111722]">Reportes recientes</h3>
              <button
                type="button"
                onClick={() => onNavigate('donaciones')}
                className="text-xs font-bold text-amber-700 hover:text-amber-900 cursor-pointer"
              >
                Ver todos →
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {realReports.length === 0 ? (
                <div className="py-5 text-center space-y-2.5">
                  <p className="text-xs text-slate-500">
                    Todavía no hay daños registrados por ciudadanos en el mapa.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('reportar')}
                    className="rounded-lg bg-[#FFCC05] hover:bg-[#F2BE00] text-[#111722] text-xs font-bold px-3.5 py-2 cursor-pointer"
                  >
                    Registrar el primer reporte
                  </button>
                </div>
              ) : (
                realReports.slice(0, 4).map((r) => (
                  <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#111722] truncate">{r.street}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {r.district} · {DAMAGE_META[r.type].short} · {r.status}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectReport(r.id)}
                      className="shrink-0 rounded-lg bg-slate-100 hover:bg-[#FFCC05] text-[#111722] text-xs font-bold px-2.5 py-1.5 transition-colors cursor-pointer"
                    >
                      Ver
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}

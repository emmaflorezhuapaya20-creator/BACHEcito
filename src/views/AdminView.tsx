import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Compass,
  MailCheck,
  MapPin,
  Navigation,
  RotateCcw,
  Send,
  ShieldAlert,
  Users,
  Video,
  X,
} from 'lucide-react';
import { BachecitoCameraPlayer, recordBachecitoFlightVideo } from '../components/BachecitoCameraPlayer';
import { ReportsGoogleMap } from '../components/BacheMaps';
import {
  BACHE_ADMIN_ACCOUNTS,
  DAMAGE_META,
  LIMA_CENTER,
  REPORT_STATUSES,
  formatDateTime,
  formatMoney,
} from '../data/limaDistricts';
import {
  adminClearAllReportsAndDonations,
  adminUpdateReportStatus,
  finalizeBachecitoDispatch,
} from '../services/bacheStore';
import type {
  ActivityEvent,
  BachecitoDispatch,
  CivicReport,
  DonationRecord,
  ReportStatus,
  UserProfile,
} from '../types/bache';

interface AdminViewProps {
  profile: UserProfile;
  reports: CivicReport[];
  donations: DonationRecord[];
  dispatches: BachecitoDispatch[];
  citizens: UserProfile[];
  activity: ActivityEvent[];
  onInspectReport: (reportId: string) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function AdminView({
  profile,
  reports,
  donations,
  dispatches,
  citizens,
  activity,
  onInspectReport,
  onToast,
}: AdminViewProps) {
  const [mapResetSeq, setMapResetSeq] = useState(0);
  const [draftStatus, setDraftStatus] = useState<Record<string, ReportStatus>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [previewDispatch, setPreviewDispatch] = useState<BachecitoDispatch | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const realReports = useMemo(() => reports.filter((r) => !r.demo), [reports]);
  const realCitizens = useMemo(
    () => citizens.filter((u) => u.role === 'user'),
    [citizens]
  );

  const donationsTotal = donations.reduce((acc, d) => acc + d.amount, 0);
  const solvedCount = realReports.filter((r) => r.status === 'Resuelto').length;
  const activeDistrictsCount = new Set(realReports.map((r) => r.district)).size;
  const latestDispatch = dispatches[0] || null;

  const handleSaveStatus = async (report: CivicReport) => {
    const nextStatus = draftStatus[report.id] || report.status;
    setSavingId(report.id);
    try {
      await adminUpdateReportStatus({
        adminProfile: profile,
        report,
        nextStatus,
      });
      onToast(`${report.id} actualizado a "${nextStatus}" y notificado.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'No se pudo actualizar el estado.', true);
    } finally {
      setSavingId(null);
    }
  };

  const handleManualDispatchNow = async (d: BachecitoDispatch) => {
    setDispatchingId(d.id);
    try {
      const reportPhoto = reports.find((r) => r.id === d.reportId)?.photo;
      const recorded = await recordBachecitoFlightVideo({
        reportId: d.reportId,
        robotCode: d.robotCode,
        street: d.street,
        district: d.district,
        damageType: d.damageType,
        destLat: d.destLat,
        destLng: d.destLng,
        distanceKm: d.distanceKm,
        photo: reportPhoto,
      });
      const deliveryMode = await finalizeBachecitoDispatch({
        dispatch: d,
        actorProfile: profile,
        videoBase64: recorded?.base64,
      });
      onToast(
        deliveryMode === 'smtp_enviado'
          ? `Correo + video enviados al Gmail ${d.userEmail}.`
          : `Confirmación y video enviados a la bandeja de ${d.userEmail}.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'No se pudo enviar la verificación.', true);
    } finally {
      setDispatchingId(null);
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await adminClearAllReportsAndDonations(profile);
      setConfirmResetOpen(false);
      onToast('Reportes, aportes y despachos reiniciados en vivo.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error al limpiar datos.', true);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
            BACHE · CONTROL CENTRAL EN VIVO
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111722] mt-1">
            Supervisión de Administradoras
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Monitorea en tiempo real cada interacción de los ciudadanos con sus cuentas de Gmail,
            sus reportes, aportes y el envío de BACHECITO.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#111722] font-bold text-xs px-4 py-2.5 transition-colors self-start cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Limpiar reportes y aportes
        </button>
      </div>

      {/* 4 Cuentas Administradoras Exclusivas */}
      <section className="bg-[#111722] text-white rounded-2xl border border-[#2A3546] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#FFCC05]">
              CUENTAS EXCLUSIVAS DE ADMINISTRADORAS
            </div>
            <h2 className="text-base font-bold mt-0.5">
              Equipo autorizado: Emma, Mia, Carolina y Michaela
            </h2>
          </div>
          <span className="text-xs text-slate-300">
            Sesión actual: <strong className="text-[#FFCC05]">{profile.name}</strong> ({profile.email})
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BACHE_ADMIN_ACCOUNTS.map((acc) => {
            const isCurrent = profile.email.toLowerCase() === acc.email.toLowerCase();
            return (
              <div
                key={acc.id}
                className={`rounded-xl border p-3 text-xs ${
                  isCurrent
                    ? 'bg-white/15 border-[#FFCC05]'
                    : 'bg-white/5 border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm text-white">{acc.name}</strong>
                  {isCurrent && (
                    <span className="text-[10px] font-bold uppercase text-[#FFCC05]">Activa</span>
                  )}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">{acc.roleTitle}</div>
                <div className="font-mono text-[11px] text-[#FFCC05] mt-2 truncate">
                  {acc.email}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Metrics Strip (100% dinámicos desde Firestore) */}
      <section aria-label="Métricas en vivo de BACHE" className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {realReports.length}
            </div>
            <div className="text-xs text-slate-500">Reportes totales / Daños registrados</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {realCitizens.length}
            </div>
            <div className="text-xs text-slate-500">Ciudadanos activos con Gmail</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {formatMoney(donationsTotal)}
            </div>
            <div className="text-xs text-slate-500">
              Total aportado · {donations.length} aportes hechos
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#111722]">
              {solvedCount}
            </div>
            <div className="text-xs text-slate-500">
              Resueltos / Reparados ({activeDistrictsCount} distritos activos)
            </div>
          </div>
        </div>
      </section>

      {/* Telemetría dinámica en vivo de BACHECITO */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
              BACHECITO EN VIVO · ENVÍOS Y CÁMARA
            </div>
            <h2 className="text-lg font-bold text-[#111722]">
              Estado del dron BACHECITO y correos a los 3 minutos
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Se actualiza automáticamente cada vez que un ciudadano reporta un daño
          </span>
        </div>

        {latestDispatch ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-lg font-extrabold font-mono tabular-nums text-[#111722]">
                {latestDispatch.distanceKm.toFixed(1)} km
              </div>
              <div className="text-[11px] text-slate-500">Última distancia calculada</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-lg font-extrabold font-mono tabular-nums text-[#111722]">
                ~{latestDispatch.etaMinutes} min
              </div>
              <div className="text-[11px] text-slate-500">Tiempo de llegada estimado</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-lg font-extrabold text-[#111722]">
                {latestDispatch.status === 'enviado'
                  ? 'Verificación enviada'
                  : `Correo en ${formatCountdown(latestDispatch.scheduledSendAtMs - nowMs)}`}
              </div>
              <div className="text-[11px] text-slate-500">Sin vuelo ni GPS de dron real</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="text-lg font-extrabold text-[#111722] truncate">
                {latestDispatch.district}
              </div>
              <div className="text-[11px] text-slate-500">Distrito de destino</div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 flex items-center gap-2.5">
            <Navigation className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Aún no hay recorridos de BACHECITO registrados. Aparecerán en vivo apenas un
              ciudadano reporte un daño.
            </span>
          </div>
        )}

        {dispatches.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                  <th className="py-2 pr-4 font-bold">Ciudadano (Gmail)</th>
                  <th className="py-2 pr-4 font-bold">Destino registrado</th>
                  <th className="py-2 pr-4 font-bold">Ruta BACHECITO</th>
                  <th className="py-2 pr-4 font-bold">Correo (3 min)</th>
                  <th className="py-2 pl-4 font-bold">Cámara / Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dispatches.map((d) => {
                  const isSent = d.status === 'enviado';
                  const rem = Math.max(0, d.scheduledSendAtMs - nowMs);
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4">
                        <div className="font-bold text-[#111722]">{d.userName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{d.userEmail}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-[#111722]">{d.street}</div>
                        <div className="text-[11px] text-slate-500">
                          {d.district} · {DAMAGE_META[d.damageType].short} ({d.reportId})
                        </div>
                        <div className="text-[10px] font-mono font-bold text-amber-800 mt-0.5">
                          Unidad asignada: {d.robotCode}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-[11px] text-slate-700">
                        {d.distanceKm.toFixed(1)} km · ~{d.etaMinutes} min
                      </td>
                      <td className="py-3 pr-4">
                        {isSent ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <MailCheck className="w-3.5 h-3.5" />
                            Enviado ({d.emailDelivery === 'smtp_enviado' ? 'Gmail' : 'BACHE'})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-mono font-bold">
                            <Clock className="w-3.5 h-3.5" />
                            En {formatCountdown(rem)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewDispatch(d)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#111722] hover:bg-slate-800 text-[#FFCC05] font-bold px-2.5 py-1.5 text-[11px] cursor-pointer whitespace-nowrap"
                          >
                            <Video className="w-3.5 h-3.5" />
                            Ver cámara
                          </button>
                          {!isSent && (
                            <button
                              type="button"
                              disabled={dispatchingId === d.id}
                              onClick={() => void handleManualDispatchNow(d)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FFCC05] hover:bg-[#F2BE00] disabled:opacity-60 text-[#111722] font-bold px-2.5 py-1.5 text-[11px] cursor-pointer whitespace-nowrap"
                            >
                              <Send className="w-3 h-3" />
                              {dispatchingId === d.id ? 'Enviando...' : 'Enviar ahora'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Ciudadanos registrados con sus Gmail (si no hay ninguno, no aparecen) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="mb-3">
          <h2 className="text-lg font-bold text-[#111722]">
            Ciudadanos registrados con Gmail ({realCitizens.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Solo se muestran personas que ingresaron con su propia cuenta de Gmail.
          </p>
        </div>

        {realCitizens.length === 0 ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-xs text-slate-500 text-center">
            Aún no hay ciudadanos registrados con su cuenta de Gmail. Aparecerán aquí en tiempo real cuando inicien sesión.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                  <th className="py-2 pr-4 font-bold">Ciudadano</th>
                  <th className="py-2 pr-4 font-bold">Gmail</th>
                  <th className="py-2 pr-4 font-bold">Distrito</th>
                  <th className="py-2 pr-4 font-bold text-right">Reportes</th>
                  <th className="py-2 pl-4 font-bold text-right">Aportes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {realCitizens.map((u) => {
                  const uReports = realReports.filter((r) => r.ownerId === u.uid).length;
                  const uDonations = donations
                    .filter((d) => d.userId === u.uid)
                    .reduce((acc, d) => acc + d.amount, 0);
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4 font-bold text-[#111722]">{u.name}</td>
                      <td className="py-2.5 pr-4 font-mono text-slate-600">{u.email}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{u.district}</td>
                      <td className="py-2.5 pr-4 text-right font-mono font-bold tabular-nums">
                        {uReports}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono font-bold tabular-nums text-emerald-700">
                        {formatMoney(uDonations)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Mapa en vivo + Feed de interacciones */}
      <div className="grid lg:grid-cols-[1.5fr_0.9fr] gap-5 items-start">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-[#111722]">
                Mapa en vivo de daños registrados
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Puntos ubicados en la dirección exacta registrada por cada ciudadano
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMapResetSeq((s) => s + 1)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 hover:text-amber-950 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              Centrar Lima
            </button>
          </div>

          <ReportsGoogleMap
            key={mapResetSeq}
            reports={realReports}
            center={LIMA_CENTER}
            zoom={12}
            heightClass="h-[420px]"
            onDonateClick={onInspectReport}
          />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-lg font-bold text-[#111722]">
            Interacciones en vivo (Gmail)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Accesos, reportes, aportes, envíos de BACHECITO y actualizaciones
          </p>
          <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto pr-1">
            {activity.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Sin interacciones registradas aún.</p>
            ) : (
              activity.slice(0, 40).map((ev) => (
                <div key={ev.id} className="py-3 text-xs">
                  <p className="font-medium text-[#111722] leading-snug">{ev.text}</p>
                  <div className="text-[11px] text-slate-500 font-mono mt-1">
                    {ev.userName}
                    {ev.userEmail ? ` (${ev.userEmail})` : ''} · {formatDateTime(ev.createdAtMs)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Incident Status Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-hidden">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#111722]">Gestión de incidencias</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cada cambio de estado notifica automáticamente al ciudadano que registró el reporte.
          </p>
        </div>

        {realReports.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            No hay incidencias ciudadanas registradas todavía.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 pr-4 font-bold">Reporte</th>
                  <th className="py-2.5 pr-4 font-bold">Ubicación</th>
                  <th className="py-2.5 pr-4 font-bold">Tipo</th>
                  <th className="py-2.5 pr-4 font-bold text-right">Recaudación</th>
                  <th className="py-2.5 pl-4 font-bold">Estado / Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {realReports.map((r) => {
                  const selected = draftStatus[r.id] || r.status;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={r.photo}
                            alt={r.id}
                            className="w-11 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div>
                            <div className="font-mono font-bold text-[#111722]">{r.id}</div>
                            <div className="text-[11px] text-slate-500">{r.reporter}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-[#111722]">{r.street}</div>
                        <div className="text-[11px] text-slate-500">{r.district}</div>
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-700">
                        {DAMAGE_META[r.type].short}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">
                        <div className="font-bold text-[#111722]">{formatMoney(r.raised)}</div>
                        <div className="text-[11px] text-slate-400">Meta {formatMoney(r.goal)}</div>
                      </td>
                      <td className="py-3 pl-4">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Estado de ${r.id}`}
                            value={selected}
                            onChange={(ev) =>
                              setDraftStatus((prev) => ({
                                ...prev,
                                [r.id]: ev.target.value as ReportStatus,
                              }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#111722] focus:border-[#FFCC05] focus:outline-none"
                          >
                            {REPORT_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={savingId === r.id}
                            onClick={() => void handleSaveStatus(r)}
                            className="rounded-lg bg-[#FFCC05] hover:bg-[#F2BE00] disabled:opacity-60 text-[#111722] font-bold px-3 py-1.5 text-xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {savingId === r.id ? 'Guardando...' : 'Actualizar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal cámara en vivo BACHECITO */}
      {previewDispatch && (
        <div
          className="fixed inset-0 z-50 bg-[#111722]/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                  CÁMARA DE {previewDispatch.robotCode} · {previewDispatch.reportId}
                </div>
                <h3 className="text-lg font-extrabold text-[#111722] mt-0.5">
                  Recorrido hacia {previewDispatch.street}, {previewDispatch.district}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ciudadano: <strong>{previewDispatch.userName}</strong> ({previewDispatch.userEmail})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDispatch(null)}
                aria-label="Cerrar cámara"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <BachecitoCameraPlayer
              reportId={previewDispatch.reportId}
              robotCode={previewDispatch.robotCode}
              street={previewDispatch.street}
              district={previewDispatch.district}
              damageType={previewDispatch.damageType}
              destLat={previewDispatch.destLat}
              destLng={previewDispatch.destLng}
              distanceKm={previewDispatch.distanceKm}
              photo={reports.find((r) => r.id === previewDispatch.reportId)?.photo}
            />
          </div>
        </div>
      )}

      {/* Confirmación limpieza */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-[#111722]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#111722]">
              ¿Limpiar todos los reportes, aportes y envíos?
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Esta acción deja la plataforma en cero reportes, cero aportes y cero envíos de
              BACHECITO, conservando a los ciudadanos registrados con Gmail.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 px-4 py-2 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleConfirmReset()}
                className="rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold px-4 py-2 cursor-pointer"
              >
                {resetting ? 'Limpiando...' : 'Confirmar limpieza'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

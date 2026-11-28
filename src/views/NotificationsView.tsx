import React, { useState } from 'react';
import { ArrowLeft, Bell, Bot, Check, Clock, MailCheck, Video, X } from 'lucide-react';
import { BachecitoCameraPlayer } from '../components/BachecitoCameraPlayer';
import { DAMAGE_META, formatDateTime } from '../data/limaDistricts';
import { markNotificationAsRead } from '../services/bacheStore';
import type {
  BacheNotification,
  BachecitoDispatch,
  CivicReport,
  UserProfile,
} from '../types/bache';

interface NotificationsViewProps {
  profile: UserProfile;
  notifications: BacheNotification[];
  dispatches: BachecitoDispatch[];
  reports: CivicReport[];
  onClose: () => void;
  onOpenReport: (reportId: string) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

export function NotificationsView({
  profile,
  notifications,
  dispatches,
  reports,
  onClose,
  onOpenReport,
  onToast,
}: NotificationsViewProps) {
  const [selectedDispatch, setSelectedDispatch] = useState<BachecitoDispatch | null>(null);

  const handleMarkRead = async (n: BacheNotification) => {
    try {
      await markNotificationAsRead(n, profile);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'No se pudo actualizar el aviso.', true);
    }
  };

  const myDispatches = dispatches.filter((d) => d.userId === profile.uid);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#EEF1F5] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-screen-title"
    >
      {/* Dedicated Screen Top Header */}
      <header className="sticky top-0 z-20 bg-[#111722] text-white border-b border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-3 py-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#FFCC05]" />
              Volver
            </button>
            <div>
              <h1
                id="notifications-screen-title"
                className="text-sm sm:text-base font-extrabold leading-tight"
              >
                Notificaciones y unidades BACHECITO
              </h1>
              <p className="text-[11px] text-slate-300">
                Robots asignados, correos a tu Gmail y cámaras en vivo
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar pantalla de notificaciones"
            className="p-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {myDispatches.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                UNIDADES DE FLOTA ASIGNADAS (+1,000 ROBOTS)
              </div>
              <h2 className="text-base font-bold text-[#111722] mt-0.5">
                Robots en ruta y videos de verificación ({myDispatches.length})
              </h2>
              <p className="text-xs text-slate-500">
                Cada reporte recibe un código único de BACHECITO y envío automático a{' '}
                <strong>{profile.email}</strong> a los 3 minutos.
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {myDispatches.map((d) => {
                const isSent = d.status === 'enviado';
                return (
                  <div
                    key={d.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#111722]">
                        {isSent ? (
                          <MailCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                        )}
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#111722] text-[#FFCC05] font-mono text-[11px] px-2 py-0.5">
                          <Bot className="w-3 h-3" />
                          {d.robotCode}
                        </span>
                        <span className="truncate">{d.emailSubject}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {d.street}, {d.district} · {DAMAGE_META[d.damageType].label} ·{' '}
                        {d.distanceKm.toFixed(1)} km (~{d.etaMinutes} min)
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {isSent
                          ? `Enviado ${formatDateTime(d.sentAtMs)} (${
                              d.emailDelivery === 'smtp_enviado'
                                ? 'Entregado a Gmail'
                                : 'Bandeja BACHE'
                            })`
                          : `Correo y video programados para ${formatDateTime(d.scheduledSendAtMs)}`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedDispatch(d)}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#111722] hover:bg-slate-800 text-[#FFCC05] text-xs font-bold px-3.5 py-2 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Ver cámara de {d.robotCode}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs">
          <div className="px-5 py-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111722]">
              Historial de notificaciones ({notifications.length})
            </h2>
          </div>

          {notifications.length === 0 ? (
            <div className="p-10 text-center">
              <Bell className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">
                Todavía no tienes notificaciones
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Cuando registres un daño, aquí verás el código exacto del BACHECITO que va a
                verificarlo y sus avisos en vivo.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  n.read ? 'bg-white' : 'bg-amber-50/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <strong className="text-sm font-bold text-[#111722]">{n.title}</strong>
                    {!n.read && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                        · Nuevo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.body}</p>
                  <div className="text-[11px] font-mono text-slate-400 mt-1.5">
                    {formatDateTime(n.createdAtMs)}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.reportId && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenReport(n.reportId);
                      }}
                      className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#111722] px-3 py-1.5 transition-colors cursor-pointer"
                    >
                      Ver reporte
                    </button>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(n)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FFCC05] hover:bg-[#F2BE00] text-[#111722] text-xs font-bold px-3 py-1.5 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Marcar leída
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      {selectedDispatch && (
        <div
          className="fixed inset-0 z-50 bg-[#111722]/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                  UNIDAD {selectedDispatch.robotCode} · VERIFICACIÓN BACHE
                </div>
                <h3 className="text-lg font-extrabold text-[#111722] mt-0.5">
                  {selectedDispatch.emailSubject}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Para: <strong>{selectedDispatch.userEmail}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDispatch(null)}
                aria-label="Cerrar correo"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 leading-relaxed">
              {selectedDispatch.emailBody}
            </div>

            <BachecitoCameraPlayer
              reportId={selectedDispatch.reportId}
              robotCode={selectedDispatch.robotCode}
              street={selectedDispatch.street}
              district={selectedDispatch.district}
              damageType={selectedDispatch.damageType}
              destLat={selectedDispatch.destLat}
              destLng={selectedDispatch.destLng}
              distanceKm={selectedDispatch.distanceKm}
              photo={reports.find((r) => r.id === selectedDispatch.reportId)?.photo}
            />
          </div>
        </div>
      )}
    </div>
  );
}

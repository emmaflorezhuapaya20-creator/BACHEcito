import React from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  Cpu,
  MailCheck,
  Radio,
  Radar,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { BACHECITO_FLEET_SIZE } from '../data/limaDistricts';

export function BachecitoInfoView() {
  return (
    <div className="space-y-6">
      {/* Hero exclusivamente informativo (imagen única de BACHECITO) */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1B2432] via-[#141C28] to-[#0E141D] text-white border border-[#2A3546] p-6 sm:p-9">
        <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-[#FFCC05]">
              <Cpu className="w-3.5 h-3.5" />
              FLOTA AUTÓNOMA BACHECITO · LIMA METROPOLITANA
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">
              Conoce cómo funciona la red{' '}
              <span className="text-[#FFCC05]">+{BACHECITO_FLEET_SIZE.toLocaleString('es-PE')} robots BACHECITO</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              BACHECITO es nuestro verificador vial inteligente diseñado para validar daños en pistas,
              ciclovías, rampas y veredas. Contamos con más de 1,000 unidades codificadas para
              atender reportes simultáneos en distintos distritos de Lima sin demoras.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-2 max-w-xl">
              <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                <div className="text-xl sm:text-2xl font-extrabold font-mono text-[#FFCC05] tabular-nums">
                  +1,250
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">Robots codificados</div>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                <div className="text-xl sm:text-2xl font-extrabold font-mono text-[#FFCC05] tabular-nums">
                  3 min
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">Envío de correo y video</div>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                <div className="text-xl sm:text-2xl font-extrabold font-mono text-[#FFCC05] tabular-nums">
                  43
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">Distritos cubiertos</div>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-6 w-full max-w-sm flex flex-col items-center">
              <img
                src="/assets/aistudio/file_000000001194820ea599b8c2a1f8d84e_ba9e2c94.png"
                alt="Robot verificador BACHECITO"
                className="w-64 h-52 sm:w-72 sm:h-60 object-contain drop-shadow-[0_20px_32px_rgba(0,0,0,0.55)]"
              />
              <div className="mt-3 text-center">
                <span className="font-mono text-xs font-bold text-[#FFCC05]">
                  SERIE OPERATIVA: BACHECITO-0001 — BACHECITO-1250
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cuadros informativos de arquitectura y sensores (sin navegación ni duplicados) */}
      <section className="space-y-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
            TECNOLOGÍA DE VERIFICACIÓN
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#111722] mt-0.5">
            ¿Qué hace cada unidad BACHECITO?
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <article className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Radio className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#111722]">Código único por reporte</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Si dos o más vecinos registran daños al mismo tiempo, el sistema asigna unidades
              distintas (por ejemplo, BACHECITO-0412 y BACHECITO-0987) y te notifica cuál va en camino.
            </p>
          </article>

          <article className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#111722]">Cámara HD y telemetría</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Graba el trayecto simulado desde nuestras instalaciones en Cercado de Lima hasta tu
              avenida, mostrando coordenadas, distancia restante y evidencia fotográfica del daño.
            </p>
          </article>

          <article className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Radar className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#111722]">Cálculo de ruta y costo</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Calcula la distancia exacta en kilómetros y estima el costo de reparación en soles
              considerando tipo de daño, tamaño (pequeño, mediano o grande), distrito y distancia.
            </p>
          </article>

          <article className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
              <MailCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#111722]">Aviso a tu Gmail en 3 min</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              A los tres minutos del registro recibes un correo automático confirmando el despacho de
              tu unidad junto con el video WebM adjunto de su cámara en vivo.
            </p>
          </article>
        </div>
      </section>

      {/* Protocolo paso a paso + Cobertura distrital */}
      <section className="grid lg:grid-cols-[1.25fr_0.75fr] gap-5 items-stretch">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
              PROTOCOLO OPERATIVO
            </div>
            <h2 className="text-lg font-extrabold text-[#111722] mt-0.5">
              Ciclo de vida de una verificación BACHECITO
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            {[
              {
                step: '01',
                title: 'Recepción y código de flota',
                desc: 'Al confirmar un daño, la central reserva un robot libre dentro del rango 0001–1250 y envía una notificación inmediata al vecino.',
              },
              {
                step: '02',
                title: 'Trazado desde base central',
                desc: 'Se estima la distancia desde Cercado de Lima hasta el punto exacto en Google Maps y se prepara el flujo visual de la cámara.',
              },
              {
                step: '03',
                title: 'Validación a los 3 minutos',
                desc: 'Se confirma la existencia del daño reportado, se remite el video en vivo al correo Gmail registrado y se habilita la campaña.',
              },
              {
                step: '04',
                title: 'Transparencia hasta reparar',
                desc: 'Las administradoras supervisan en vivo el avance de recaudación y cambian la etapa hasta marcar el punto como Reparado.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5"
              >
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#111722] text-[#FFCC05] font-mono text-[11px] font-bold">
                    {item.step}
                  </span>
                  <strong className="text-xs font-extrabold text-[#111722]">{item.title}</strong>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#111722] text-white rounded-2xl border border-[#2A3546] p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#FFCC05]">
              <Compass className="w-3.5 h-3.5" />
              DESPLIEGUE SIMULTÁNEO
            </div>
            <h2 className="text-lg font-extrabold">Cobertura en toda Lima Metropolitana</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Nuestra arquitectura digital permite asignar unidades paralelas en las cuatro zonas de
              la capital sin colisiones ni listas de espera:
            </p>

            <div className="space-y-2 pt-1 text-xs">
              {[
                ['Lima Centro', 'Cercado, Miraflores, San Isidro, Lince, Jesús María, Breña, Surquillo'],
                ['Lima Norte', 'Los Olivos, Independencia, San Martín de Porres, Comas, Puente Piedra'],
                ['Lima Sur', 'Barranco, Chorrillos, Surco, San Juan de Miraflores, Villa El Salvador'],
                ['Lima Este', 'San Borja, La Molina, Ate, Santa Anita, San Juan de Lurigancho'],
              ].map(([zone, districts]) => (
                <div key={zone} className="rounded-xl bg-white/5 border border-white/10 px-3 py-2">
                  <div className="font-bold text-[#FFCC05] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {zone}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{districts}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-[11px] text-slate-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#FFCC05] shrink-0" />
            <span>
              <Zap className="w-3 h-3 inline text-[#FFCC05] mr-1" />
              Verificación ciudadana digital: no emplea drones físicos ni GPS de hardware externo.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

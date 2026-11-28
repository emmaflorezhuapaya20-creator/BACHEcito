import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  LocateFixed,
  MapPin,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { ReportPickerGoogleMap } from '../components/BacheMaps';
import {
  DAMAGE_META,
  DAMAGE_SIZE_OPTIONS,
  HQ_DEMO_ORIGIN,
  SORTED_DISTRICT_NAMES,
  URGENCY_LEVELS,
  calculateEstimatedRepairCost,
  centerOfDistrict,
  formatMoney,
  haversineKm,
} from '../data/limaDistricts';
import { compressImageToJpeg, submitCivicReport } from '../services/bacheStore';
import type { DamageKind, DamageSize, UrgencyLevel, UserProfile } from '../types/bache';

interface ReportViewProps {
  profile: UserProfile;
  existingRobotCodes?: string[];
  onReportCreated: (reportId: string) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

export function ReportView({
  profile,
  existingRobotCodes = [],
  onReportCreated,
  onToast,
}: ReportViewProps) {
  const [type, setType] = useState<DamageKind>('bache');
  const [size, setSize] = useState<DamageSize>('Mediano');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState(profile.city || 'Lima Metropolitana');
  const [district, setDistrict] = useState(profile.district || 'Miraflores');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<UrgencyLevel>('Media');
  const [pickedPoint, setPickedPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [streetLocateSeq, setStreetLocateSeq] = useState(0);
  const [photos, setPhotos] = useState<string[]>([]);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (profile.district) {
      setDistrict(profile.district);
    }
  }, [profile.district]);

  const handlePhotoUpload = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback('');
    const files = Array.from(ev.target.files || []);
    if (!files.length) return;
    if (files.length + photos.length > 3) {
      setFeedback('Puedes adjuntar como máximo 3 fotografías por reporte.');
      ev.target.value = '';
      return;
    }

    setProcessingPhotos(true);
    try {
      const compressed = await Promise.all(files.map(compressImageToJpeg));
      setPhotos((prev) => [...prev, ...compressed].slice(0, 3));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudieron procesar las fotos.');
    } finally {
      setProcessingPhotos(false);
      ev.target.value = '';
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      onToast('Tu navegador no permite geolocalización.', true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickedPoint({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        onToast('Ubicación GPS fijada en el mapa.');
      },
      () => {
        onToast('No se pudo obtener tu GPS. Puedes marcar el punto directamente en el mapa.', true);
      },
      { enableHighAccuracy: true, timeout: 9000 }
    );
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setFeedback('');

    if (!photos.length) {
      setFeedback('Adjunta al menos una fotografía clara del daño.');
      return;
    }
    if (!pickedPoint) {
      setFeedback('Marca la ubicación exacta del daño en el mapa.');
      return;
    }

    setSubmitting(true);
    try {
      const { reportId, robotCode } = await submitCivicReport({
        profile,
        type,
        size,
        street,
        district,
        city,
        description,
        urgency,
        lat: pickedPoint.lat,
        lng: pickedPoint.lng,
        photos,
        existingRobotCodes,
      });
      onToast(
        `Reporte ${reportId} registrado. Robot ${robotCode} asignado (correo y video en 3 min).`
      );
      onReportCreated(reportId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo enviar el reporte.';
      setFeedback(msg);
      onToast(msg, true);
    } finally {
      setSubmitting(false);
    }
  };

  const districtCenter = centerOfDistrict(district);
  const referencePoint = pickedPoint || districtCenter;
  const previewDistanceKm = Number(haversineKm(HQ_DEMO_ORIGIN, referencePoint).toFixed(1));
  const previewCost = calculateEstimatedRepairCost({
    type,
    size,
    district,
    distanceKm: previewDistanceKm,
  });

  const externalMapUrl = pickedPoint
    ? `https://www.google.com/maps/search/?api=1&query=${pickedPoint.lat},${pickedPoint.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${districtCenter.lat},${districtCenter.lng}`;

  return (
    <div className="grid lg:grid-cols-[1.35fr_0.65fr] gap-6 items-start">
      <form
        onSubmit={(ev) => void handleSubmit(ev)}
        className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 space-y-6"
      >
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
            REPORTE GEOLOCALIZADO
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111722] mt-1">
            Reportar un daño en la vía
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Identifica baches, ciclovías rotas, rampas o veredas dañadas en Lima Metropolitana.
          </p>
        </div>

        {/* Photo + Damage Type & Size */}
        <div className="grid md:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
          <div>
            <div className="text-xs font-bold text-slate-800 mb-1">
              Fotografías del daño <span className="text-red-600">*</span>
            </div>
            <p className="text-[11px] text-slate-500 mb-2.5">
              Hasta 3 fotografías (JPG, PNG o WebP). Se optimizan automáticamente.
            </p>
            <label className="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-amber-50/40 hover:border-amber-400 p-5 text-center cursor-pointer transition-colors">
              <Camera className="w-6 h-6 text-amber-600 mb-1.5" />
              <span className="text-xs font-bold text-[#111722]">
                {processingPhotos ? 'Procesando imágenes...' : 'Subir fotografías'}
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5">
                {photos.length}/3 adjuntas
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(ev) => void handlePhotoUpload(ev)}
                className="sr-only"
              />
            </label>

            {photos.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {photos.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative group rounded-lg overflow-hidden border border-slate-200 aspect-4/3"
                  >
                    <img
                      src={src}
                      alt={`Evidencia ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Quitar foto ${idx + 1}`}
                      className="absolute top-1 right-1 bg-[#111722]/80 text-white p-1 rounded-md opacity-90 hover:bg-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <div className="text-xs font-bold text-slate-800 mb-1">
                Tipo de daño <span className="text-red-600">*</span>
              </div>
              <p className="text-[11px] text-slate-500 mb-2">
                Define el color del punto en el mapa y el costo base.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(DAMAGE_META) as DamageKind[]).map((key) => {
                  const item = DAMAGE_META[key];
                  const active = type === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setType(key)}
                      className={`text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#FFCC05]/20 border-[#D97706] text-[#111722] font-bold'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.short}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-800 mb-1.5">
                Tamaño aproximado del daño <span className="text-red-600">*</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DAMAGE_SIZE_OPTIONS.map((opt) => {
                  const active = size === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSize(opt.value)}
                      className={`rounded-xl border p-2 text-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#111722] border-[#111722] text-[#FFCC05]'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {opt.areaHint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Location & Google Map Picker */}
        <div className="space-y-4 pt-4 border-t border-slate-100">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-800">
                Avenida / Calle <span className="text-red-600">*</span>
                <div className="mt-1.5 flex gap-2">
                  <input
                    required
                    minLength={3}
                    maxLength={140}
                    value={street}
                    onChange={(ev) => setStreet(ev.target.value)}
                    placeholder="Ej.: Av. Alfredo Benavides 1540"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#111722] focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={street.trim().length < 3}
                    onClick={() => setStreetLocateSeq((s) => s + 1)}
                    title="Ubicar esta dirección en el mapa"
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-slate-100 hover:bg-[#FFCC05] disabled:opacity-50 text-[#111722] font-bold text-xs px-3 py-2 transition-colors cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Ubicar
                  </button>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-slate-800">
                Ciudad <span className="text-red-600">*</span>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={city}
                  onChange={(ev) => setCity(ev.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-[#111722] focus:border-[#FFCC05] focus:outline-none"
                />
              </label>

              <label className="block text-xs font-bold text-slate-800">
                Distrito <span className="text-red-600">*</span>
                <select
                  value={district}
                  onChange={(ev) => {
                    setDistrict(ev.target.value);
                    setPickedPoint(null);
                  }}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-[#111722] bg-white focus:border-[#FFCC05] focus:outline-none"
                >
                  {SORTED_DISTRICT_NAMES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div>
                <div className="text-xs font-bold text-slate-800">
                  Ubicación exacta en Google Maps <span className="text-red-600">*</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  El mapa se centra automáticamente en el distrito y la avenida ingresada. También puedes hacer clic directo.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLocateMe}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#111722] text-xs font-bold px-3 py-2 transition-colors cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5 text-amber-600" />
                Mi ubicación GPS
              </button>
            </div>

            <ReportPickerGoogleMap
              center={districtCenter}
              district={district}
              street={street}
              streetLocateSeq={streetLocateSeq}
              pickedPoint={pickedPoint}
              onPickPoint={(pt, addressHint) => {
                setPickedPoint(pt);
                if (addressHint && !street.trim()) {
                  setStreet(addressHint.slice(0, 140));
                }
              }}
            />

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-mono text-slate-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 tabular-nums flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                {pickedPoint
                  ? `${pickedPoint.lat.toFixed(5)}, ${pickedPoint.lng.toFixed(5)} (${district})`
                  : `Mapa centrado en ${district} · Marca el punto exacto`}
              </div>

              <a
                href={externalMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-[#111722] underline underline-offset-2"
              >
                Ver calle en Google Maps
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Description & Urgency + Cost Estimate */}
        <div className="grid md:grid-cols-[1.3fr_0.7fr] gap-5 pt-4 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-800">
            Descripción / Testimonio <span className="text-red-600">*</span>
            <textarea
              required
              minLength={10}
              maxLength={1000}
              rows={4}
              value={description}
              onChange={(ev) => setDescription(ev.target.value)}
              placeholder="Describe brevemente el estado de la vía y cómo afecta a peatones, ciclistas o vehículos..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#111722] focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
            />
            <span className="block text-[11px] font-normal text-slate-400 mt-1 text-right font-mono tabular-nums">
              {description.length}/1000
            </span>
          </label>

          <div className="space-y-3">
            <div>
              <div className="text-xs font-bold text-slate-800 mb-1.5">
                Urgencia orientativa
              </div>
              <div className="grid grid-cols-3 gap-2">
                {URGENCY_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setUrgency(level)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      urgency === level
                        ? 'bg-[#111722] border-[#111722] text-[#FFCC05]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Estimación de reparación
              </div>
              <div className="text-lg font-extrabold font-mono tabular-nums text-[#111722] mt-0.5">
                {formatMoney(previewCost)}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                Calculado según {DAMAGE_META[type].short.toLowerCase()}, tamaño {size.toLowerCase()},{' '}
                {district} ({previewDistanceKm.toFixed(1)} km).
              </div>
            </div>
          </div>
        </div>

        {feedback && (
          <p
            className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl p-3"
            role="alert"
          >
            {feedback}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || processingPhotos}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] disabled:opacity-60 text-[#111722] font-bold py-3.5 px-5 text-sm transition-colors cursor-pointer"
        >
          <Send className="w-4 h-4" />
          {submitting ? 'Registrando reporte...' : 'Enviar reporte a BACHE'}
        </button>
      </form>

      {/* Sidebar */}
      <aside className="space-y-5">
        <div className="rounded-2xl bg-gradient-to-br from-[#1B2432] to-[#111722] border border-[#2A3546] text-white p-5">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/aistudio/file_000000001194820ea599b8c2a1f8d84e_ba9e2c94.png"
              alt="BACHECITO"
              className="w-24 h-24 sm:w-28 sm:h-28 object-contain shrink-0 drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]"
            />
            <div className="text-xs text-slate-200 leading-relaxed">
              <strong className="text-[#FFCC05] block mb-0.5">Flota de +1,000 BACHECITOs</strong>
              Al enviar tu reporte se asignará un código único de robot disponible para verificar el
              daño y enviarte el video a tu Gmail en 3 minutos.
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-bold text-[#111722]">¿Cómo funciona?</h2>
          <div className="mt-3.5 space-y-3 text-xs">
            {[
              ['1', 'Reportas', 'Subes fotografía, tamaño, descripción y ubicación exacta en Google Maps.'],
              ['2', 'Asignación única', 'Una unidad codificada (ej. BACHECITO-0482) toma tu caso y te notifica.'],
              ['3', 'Correo y video (3 min)', 'Recibes confirmación en tu Gmail junto con el video grabado en vivo.'],
              ['4', 'Campaña en Donaciones', 'Tu reporte aparece con costo estimado y barra de etapas para recaudar su reparación.'],
            ].map(([num, title, desc]) => (
              <div key={num} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-lg bg-[#FFCC05] text-[#111722] font-extrabold font-mono flex items-center justify-center shrink-0">
                  {num}
                </span>
                <div>
                  <strong className="text-[#111722] block">{title}</strong>
                  <span className="text-slate-500">{desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="text-base font-bold text-[#111722]">Tu cuenta ciudadana</h2>
          <div className="mt-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFCC05] text-[#111722] font-extrabold flex items-center justify-center shrink-0">
              {profile.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#111722] truncate">{profile.name}</div>
              <div className="text-xs text-slate-500 truncate">{profile.email}</div>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-3 leading-relaxed">
            {profile.publicName
              ? 'Tu nombre aparecerá junto a tu reporte y en la tarjeta de Donaciones.'
              : 'Tu reporte se publicará como "Vecino/a de BACHE".'}
          </p>
        </div>
      </aside>
    </div>
  );
}

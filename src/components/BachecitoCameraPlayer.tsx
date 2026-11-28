import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw, Video } from 'lucide-react';
import { DAMAGE_META, HQ_DEMO_ORIGIN } from '../data/limaDistricts';
import type { DamageKind } from '../types/bache';

interface FlightFrameParams {
  reportId: string;
  robotCode?: string;
  street: string;
  district: string;
  damageType: DamageKind;
  destLat: number;
  destLng: number;
  distanceKm: number;
  photo?: string;
}

function drawFlightFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  params: FlightFrameParams,
  photoImg: HTMLImageElement | null
) {
  const clamped = Math.max(0, Math.min(1, progress));
  const curLat = HQ_DEMO_ORIGIN.lat + (params.destLat - HQ_DEMO_ORIGIN.lat) * clamped;
  const curLng = HQ_DEMO_ORIGIN.lng + (params.destLng - HQ_DEMO_ORIGIN.lng) * clamped;
  const remainingKm = Math.max(0, params.distanceKm * (1 - clamped));
  const dmg = DAMAGE_META[params.damageType];

  // Fondo nocturno/asfalto con perspectiva de cámara aérea en movimiento
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0B121D');
  bg.addColorStop(0.45, '#172234');
  bg.addColorStop(1, '#1E293B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Horizonte y perspectiva de vía urbana animada
  const horizonY = height * 0.34;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, horizonY);

  // Cuadrícula urbana en movimiento
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  const gridOffset = (clamped * 360) % 40;
  for (let i = 0; i < 10; i++) {
    const y = horizonY + Math.pow(i / 10, 1.55) * (height - horizonY) + (gridOffset * 0.25);
    if (y <= height) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(width / 2 + i * 24, horizonY);
    ctx.lineTo(width / 2 + i * 115, height);
    ctx.stroke();
  }

  // Avenida central en perspectiva
  ctx.fillStyle = '#263244';
  ctx.beginPath();
  ctx.moveTo(width * 0.44, horizonY);
  ctx.lineTo(width * 0.56, horizonY);
  ctx.lineTo(width * 0.78, height);
  ctx.lineTo(width * 0.22, height);
  ctx.closePath();
  ctx.fill();

  // Líneas viales amarillas moviéndose con el desplazamiento
  ctx.strokeStyle = '#FFCC05';
  ctx.lineWidth = 3;
  const dashShift = (clamped * 900) % 48;
  ctx.setLineDash([24, 24]);
  ctx.lineDashOffset = -dashShift;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, horizonY + 8);
  ctx.lineTo(width * 0.5, height);
  ctx.stroke();
  ctx.setLineDash([]);

  // Siluetas urbanas laterales en horizonte
  ctx.fillStyle = '#1E293B';
  const buildings = [0.06, 0.14, 0.23, 0.31, 0.68, 0.77, 0.86, 0.93];
  buildings.forEach((bx, idx) => {
    const bh = 24 + ((idx * 17) % 34);
    ctx.fillRect(width * bx - 14, horizonY - bh, 28, bh);
  });

  // Retícula de cámara en vivo en el centro
  const cx = width * 0.5;
  const cy = height * 0.58;
  ctx.strokeStyle = clamped > 0.78 ? '#22C55E' : '#FFCC05';
  ctx.lineWidth = 2;
  const r = 38;
  // Esquinas del visor
  const corners: Array<[number, number, number, number]> = [
    [cx - r, cy - r, 1, 1],
    [cx + r, cy - r, -1, 1],
    [cx - r, cy + r, 1, -1],
    [cx + r, cy + r, -1, -1],
  ];
  corners.forEach(([x, y, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(x, y + dy * 14);
    ctx.lineTo(x, y);
    ctx.lineTo(x + dx * 14, y);
    ctx.stroke();
  });

  // Al llegar al destino (>76%), mostrar evidencia del punto de daño
  if (clamped >= 0.72) {
    const cardW = 152;
    const cardH = 104;
    const cardX = width - cardW - 18;
    const cardY = 58;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 2;
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    if (photoImg && photoImg.complete && photoImg.naturalWidth > 0) {
      ctx.drawImage(photoImg, cardX + 6, cardY + 6, cardW - 12, 68);
    } else {
      ctx.fillStyle = dmg.color;
      ctx.fillRect(cardX + 6, cardY + 6, cardW - 12, 68);
    }
    ctx.fillStyle = '#4ADE80';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('VERIFICACIÓN EN PUNTO', cardX + 8, cardY + 88);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(dmg.short.toUpperCase(), cardX + 8, cardY + 100);
  }

  // Barra superior HUD
  ctx.fillStyle = 'rgba(11, 18, 29, 0.85)';
  ctx.fillRect(0, 0, width, 44);

  // Punto rojo REC
  const blink = Math.floor(clamped * 24) % 2 === 0;
  ctx.fillStyle = blink ? '#EF4444' : '#991B1B';
  ctx.beginPath();
  ctx.arc(20, 22, 5, 0, Math.PI * 2);
  ctx.fill();

  const unitCode = (params.robotCode || 'BACHECITO-0001').toUpperCase();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`EN VIVO · CÁMARA ${unitCode}`, 34, 26);

  ctx.fillStyle = '#FFCC05';
  ctx.textAlign = 'right';
  ctx.fillText(`${params.reportId} · ${dmg.short.toUpperCase()}`, width - 16, 26);
  ctx.textAlign = 'left';

  // Barra inferior telemetría y ruta
  ctx.fillStyle = 'rgba(11, 18, 29, 0.9)';
  ctx.fillRect(0, height - 66, width, 66);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 11px sans-serif';
  const routeLabel =
    clamped < 0.78
      ? `Instalaciones BACHE (Cercado de Lima) → ${params.street}, ${params.district}`
      : `Destino alcanzado: ${params.street}, ${params.district} · Verificando daño`;
  ctx.fillText(routeLabel.slice(0, 68), 16, height - 42);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '11px monospace';
  ctx.fillText(
    `GPS: ${curLat.toFixed(4)}, ${curLng.toFixed(4)}   RESTANTE: ${remainingKm.toFixed(2)} km`,
    16,
    height - 20
  );

  // Barra de progreso
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(16, height - 10, width - 32, 4);
  ctx.fillStyle = clamped >= 0.78 ? '#22C55E' : '#FFCC05';
  ctx.fillRect(16, height - 10, (width - 32) * clamped, 4);
}

export async function recordBachecitoFlightVideo(
  params: FlightFrameParams
): Promise<{ blob: Blob; base64: string } | null> {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.captureStream !== 'function') {
    return null;
  }

  let photoImg: HTMLImageElement | null = null;
  if (params.photo) {
    photoImg = new Image();
    photoImg.crossOrigin = 'anonymous';
    photoImg.src = params.photo;
    await new Promise<void>((resolve) => {
      if (!photoImg) return resolve();
      photoImg.onload = () => resolve();
      photoImg.onerror = () => resolve();
      window.setTimeout(resolve, 400);
    });
  }

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
    ? 'video/webm;codecs=vp8'
    : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : '';

  if (!mimeType) return null;

  const stream = canvas.captureStream(20);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 480_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const durationMs = 3600;
  const start = performance.now();

  recorder.start();

  await new Promise<void>((resolve) => {
    const step = () => {
      const elapsed = performance.now() - start;
      const p = Math.min(1, elapsed / durationMs);
      drawFlightFrame(ctx, canvas.width, canvas.height, p, params, photoImg);
      if (p < 1) {
        window.requestAnimationFrame(step);
      } else {
        window.setTimeout(() => {
          recorder.stop();
          resolve();
        }, 120);
      }
    };
    window.requestAnimationFrame(step);
  });

  const blob = await new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    if (recorder.state === 'inactive') {
      resolve(new Blob(chunks, { type: 'video/webm' }));
    }
  });

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo codificar el video.'));
    reader.readAsDataURL(blob);
  });

  return { blob, base64 };
}

interface BachecitoCameraPlayerProps extends FlightFrameParams {
  autoPlay?: boolean;
  compact?: boolean;
}

export function BachecitoCameraPlayer({
  reportId,
  robotCode,
  street,
  district,
  damageType,
  destLat,
  destLng,
  distanceKm,
  photo,
  autoPlay = true,
  compact = false,
}: BachecitoCameraPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoRef = useRef<HTMLImageElement | null>(null);
  const [playing, setPlaying] = useState(autoPlay);
  const [progress, setProgress] = useState(0);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setProgress(0);
    setPlaying(autoPlay);
    if (photo) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = photo;
      photoRef.current = img;
    } else {
      photoRef.current = null;
    }
  }, [reportId, robotCode, street, district, damageType, destLat, destLng, photo, autoPlay]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawFlightFrame(
      ctx,
      canvas.width,
      canvas.height,
      progress,
      { reportId, robotCode, street, district, damageType, destLat, destLng, distanceKm, photo },
      photoRef.current
    );
  }, [progress, reportId, robotCode, street, district, damageType, destLat, destLng, distanceKm, photo]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setProgress((prev) => {
        const next = prev + dt / 7500;
        if (next >= 1) {
          setPlaying(false);
          return 1;
        }
        return next;
      });
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing]);

  const handleDownloadVideo = async () => {
    setDownloading(true);
    try {
      const recorded = await recordBachecitoFlightVideo({
        reportId,
        robotCode,
        street,
        district,
        damageType,
        destLat,
        destLng,
        distanceKm,
        photo,
      });
      if (!recorded) return;
      const url = URL.createObjectURL(recorded.blob);
      const a = document.createElement('a');
      const unitSlug = (robotCode || 'bachecito').toLowerCase();
      a.href = url;
      a.download = `${unitSlug}-${reportId}.webm`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0B121D] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800 text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#FFCC05]">
          <Video className="w-3.5 h-3.5" />
          Cámara en vivo de {robotCode || 'BACHECITO'}
        </span>
        <span className="font-mono text-slate-400">
          {progress >= 1 ? 'Verificación completa' : `${Math.round(progress * 100)}% recorrido`}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={compact ? 300 : 360}
        className="w-full h-auto block bg-[#0B121D]"
      />

      <div className="px-3.5 py-2.5 bg-[#111722] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (progress >= 1) setProgress(0);
              setPlaying((p) => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFCC05] hover:bg-[#F2BE00] text-[#111722] text-xs font-bold px-3 py-1.5 cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pausar' : progress >= 1 ? 'Ver de nuevo' : 'Reproducir'}
          </button>

          <button
            type="button"
            onClick={() => {
              setProgress(0);
              setPlaying(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 text-xs font-semibold px-2.5 py-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={() => void handleDownloadVideo()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-60 text-xs font-semibold px-3 py-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#FFCC05]" />
          {downloading ? 'Grabando video...' : 'Descargar video (.webm)'}
        </button>
      </div>
    </div>
  );
}

import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface DispatchEmailPayload {
  to?: string;
  subject?: string;
  body?: string;
  reportId?: string;
  robotCode?: string;
  street?: string;
  district?: string;
  damageLabel?: string;
  distanceKm?: number;
  videoBase64?: string;
  videoMimeType?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.post('/api/bachecito/send-email', async (req, res) => {
    const payload = (req.body || {}) as DispatchEmailPayload;
    const to = String(payload.to || '').trim();
    const subject = String(payload.subject || 'BACHECITO ya fue enviado a verificar tu reporte').trim();
    const body = String(payload.body || '').trim();
    const reportId = String(payload.reportId || 'BCH').replace(/[^a-zA-Z0-9_-]/g, '');
    const robotCode = String(payload.robotCode || 'BACHECITO-0001').replace(/[^a-zA-Z0-9_-]/g, '');
    const street = String(payload.street || '').trim();
    const district = String(payload.district || '').trim();
    const damageLabel = String(payload.damageLabel || '').trim();
    const distanceKm = Number(payload.distanceKm || 0);

    if (!to || !to.includes('@')) {
      res.status(400).json({ ok: false, error: 'Correo de destino inválido.' });
      return;
    }

    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();
    const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const smtpFrom = process.env.SMTP_FROM?.trim() || (smtpUser ? `BACHE Lima <${smtpUser}>` : 'BACHE Lima <no-reply@bache.pe>');

    if (!smtpUser || !smtpPass) {
      res.json({
        ok: true,
        deliveredExternally: false,
        mode: 'bandeja_bache',
        message: 'Registrado en bandeja BACHE (agrega SMTP_USER y SMTP_PASS para envío Gmail externo).',
      });
      return;
    }

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      const attachments: Array<{ filename: string; content: Buffer; contentType: string }> = [];
      if (payload.videoBase64 && typeof payload.videoBase64 === 'string') {
        const cleanB64 = payload.videoBase64.replace(/^data:[^;]+;base64,/, '');
        const buffer = Buffer.from(cleanB64, 'base64');
        if (buffer.length > 0 && buffer.length <= 6_000_000) {
          attachments.push({
            filename: `${robotCode.toLowerCase()}-${reportId || 'recorrido'}.webm`,
            content: buffer,
            contentType: payload.videoMimeType || 'video/webm',
          });
        }
      }

      const html = `
        <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <div style="background:#111722;color:#ffffff;padding:20px 24px;">
            <div style="font-size:11px;letter-spacing:2px;color:#FFCC05;font-weight:bold;text-transform:uppercase;">BACHE · Lima Metropolitana</div>
            <h2 style="margin:6px 0 0;font-size:20px;">${escapeHtml(robotCode)} ya fue enviado</h2>
          </div>
          <div style="padding:20px 24px;color:#1e293b;font-size:14px;line-height:1.6;">
            <p>${escapeHtml(body)}</p>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;margin:16px 0;">
              <div><strong>Código de reporte:</strong> ${escapeHtml(reportId)}</div>
              <div><strong>Robot asignado:</strong> ${escapeHtml(robotCode)}</div>
              <div><strong>Tipo de daño:</strong> ${escapeHtml(damageLabel)}</div>
              <div><strong>Destino:</strong> ${escapeHtml(street)}, ${escapeHtml(district)}</div>
              <div><strong>Distancia desde instalaciones BACHE:</strong> ${distanceKm.toFixed(1)} km</div>
            </div>
            <p style="font-size:12px;color:#64748b;">Se adjunta el video grabado por la cámara de ${escapeHtml(robotCode)} durante su recorrido desde nuestras instalaciones hasta el punto registrado.</p>
          </div>
        </div>
      `;

      await transporter.sendMail({
        from: smtpFrom,
        to,
        subject,
        text: `${body}\n\nReporte: ${reportId}\nRobot asignado: ${robotCode}\nDaño: ${damageLabel}\nDestino: ${street}, ${district}\nDistancia: ${distanceKm.toFixed(1)} km`,
        html,
        attachments,
      });

      res.json({
        ok: true,
        deliveredExternally: true,
        mode: 'smtp_enviado',
      });
    } catch (err) {
      console.error('SMTP email dispatch error:', err);
      res.json({
        ok: true,
        deliveredExternally: false,
        mode: 'bandeja_bache',
        warning: err instanceof Error ? err.message : 'SMTP error',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`BACHE server running on http://0.0.0.0:${port}`);
  });
}

void startServer();

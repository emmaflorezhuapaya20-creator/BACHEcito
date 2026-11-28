import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  DAMAGE_META,
  DISPATCH_DELAY_MS,
  HQ_DEMO_ORIGIN,
  calculateEstimatedRepairCost,
  estimateBachecitoEtaMinutes,
  findAdminConfigByEmail,
  formatMoney,
  generateUniqueRobotCode,
  haversineKm,
  isAdminEmail,
} from '../data/limaDistricts';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ActivityEvent,
  BacheNotification,
  BachecitoDispatch,
  CivicReport,
  DamageKind,
  DamageSize,
  DispatchEmailDelivery,
  DonationRecord,
  PaymentMethod,
  ReportStatus,
  UrgencyLevel,
  UserProfile,
} from '../types/bache';

export function makeDocId(prefix: string): string {
  const rand =
    globalThis.crypto?.randomUUID?.()?.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) ||
    `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rand}`;
}

export function tsToMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export async function compressImageToJpeg(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Adjunta una imagen válida (JPG, PNG o WebP).');
  }
  if (file.size > 10_000_000) {
    throw new Error('La fotografía supera el límite de 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('No se pudo leer la fotografía.'));
      image.src = objectUrl;
    });

    const maxDim = 760;
    const scale = Math.min(1, maxDim / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo procesar la fotografía.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    let quality = 0.68;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > 230_000 && quality > 0.35) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    if (dataUrl.length > 245_000) {
      throw new Error('La imagen sigue siendo muy pesada; prueba con otra foto.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return mapUserProfileDoc(snap.id, raw);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createCitizenProfile(params: {
  uid: string;
  email: string;
  name: string;
  district: string;
  publicName: boolean;
  avatar?: string;
}): Promise<UserProfile> {
  const matchedAdmin = findAdminConfigByEmail(params.email);
  const isDefaultAdmin = isAdminEmail(params.email);
  const role: 'user' | 'admin' = isDefaultAdmin ? 'admin' : 'user';
  const cleanName = (matchedAdmin?.name || params.name).trim().slice(0, 80) || 'Ciudadano BACHE';
  const cleanDistrict = params.district.trim().slice(0, 80) || 'Miraflores';
  const cleanEmail = params.email.trim().slice(0, 160);

  const profilePayload: Record<string, unknown> = {
    uid: params.uid,
    name: cleanName,
    email: cleanEmail,
    city: 'Lima Metropolitana',
    district: cleanDistrict,
    publicName: params.publicName,
    role,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.avatar && params.avatar.length <= 250_000) {
    profilePayload.avatar = params.avatar;
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', params.uid), profilePayload);

  // Solo los ciudadanos reales registrados con su Gmail se cuentan en el directorio ciudadano.
  if (role === 'user') {
    batch.set(doc(db, 'publicDirectory', params.uid), {
      uid: params.uid,
      district: cleanDistrict,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
  }

  const actId = makeDocId('ACT');
  batch.set(doc(db, 'activity', actId), {
    id: actId,
    type: isDefaultAdmin ? 'login' : 'user',
    text: isDefaultAdmin
      ? `Administradora ${cleanName} (${cleanEmail}) inició sesión en el panel central.`
      : `Nuevo ciudadano con Gmail (${cleanEmail}) registrado en ${cleanDistrict}.`,
    userName: cleanName,
    userEmail: cleanEmail,
    userId: params.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }

  return {
    uid: params.uid,
    name: cleanName,
    email: cleanEmail,
    city: 'Lima Metropolitana',
    district: cleanDistrict,
    publicName: params.publicName,
    avatar: params.avatar,
    role,
    createdAtMs: Date.now(),
  };
}

export async function logUserSignInEvent(profile: UserProfile): Promise<void> {
  const actId = makeDocId('ACT');
  try {
    await setDoc(doc(db, 'activity', actId), {
      id: actId,
      type: 'login',
      text:
        profile.role === 'admin'
          ? `Administradora ${profile.name} (${profile.email}) ingresó al panel.`
          : `${profile.name} (${profile.email}) inició sesión con Google.`,
      userName: profile.name.slice(0, 80),
      userEmail: profile.email.slice(0, 160),
      userId: profile.uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('No se pudo registrar evento de acceso:', err);
  }
}

export async function removeAdminFromPublicDirectory(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'publicDirectory', uid));
  } catch {
    // Ignorar si no existe
  }
}

export async function ensureCitizenRoleAndDirectory(profile: UserProfile): Promise<UserProfile> {
  const batch = writeBatch(db);
  if (profile.role === 'admin') {
    batch.update(doc(db, 'users', profile.uid), {
      role: 'user',
      updatedAt: serverTimestamp(),
    });
  }
  const pubSnap = await getDoc(doc(db, 'publicDirectory', profile.uid));
  if (!pubSnap.exists()) {
    batch.set(doc(db, 'publicDirectory', profile.uid), {
      uid: profile.uid,
      district: profile.district || 'Miraflores',
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
  }
  if (profile.role === 'admin' || !pubSnap.exists()) {
    await batch.commit();
  }
  return { ...profile, role: 'user' };
}

export async function updateCitizenProfile(
  uid: string,
  email: string,
  updates: {
    name: string;
    city: string;
    district: string;
    publicName: boolean;
    avatar?: string;
  },
  ownReports: CivicReport[]
): Promise<void> {
  const cleanName = updates.name.trim().slice(0, 80);
  const cleanCity = updates.city.trim().slice(0, 80) || 'Lima Metropolitana';
  const cleanDistrict = updates.district.trim().slice(0, 80);
  if (cleanName.length < 2) {
    throw new Error('El nombre debe tener al menos 2 caracteres.');
  }

  const payload: Record<string, unknown> = {
    name: cleanName,
    city: cleanCity,
    district: cleanDistrict,
    publicName: updates.publicName,
    updatedAt: serverTimestamp(),
  };
  if (updates.avatar && updates.avatar.length <= 250_000) {
    payload.avatar = updates.avatar;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), payload);
  batch.update(doc(db, 'publicDirectory', uid), { district: cleanDistrict });

  for (const r of ownReports) {
    if (r.ownerId === uid && r.status !== 'Resuelto') {
      batch.update(doc(db, 'reports', r.id), {
        reporter: cleanName,
        publicName: updates.publicName,
        updatedAt: serverTimestamp(),
      });
    }
  }

  const actId = makeDocId('ACT');
  batch.set(doc(db, 'activity', actId), {
    id: actId,
    type: 'profile',
    text: `Actualizó su perfil ciudadano (${cleanDistrict}).`,
    userName: cleanName,
    userEmail: email.slice(0, 160),
    userId: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function submitCivicReport(params: {
  profile: UserProfile;
  type: DamageKind;
  size: DamageSize;
  street: string;
  district: string;
  city: string;
  description: string;
  urgency: UrgencyLevel;
  lat: number;
  lng: number;
  photos: string[];
  existingRobotCodes?: string[];
}): Promise<{ reportId: string; robotCode: string }> {
  const cleanStreet = params.street.trim().slice(0, 140);
  const cleanDesc = params.description.trim().slice(0, 1000);
  const cleanCity = params.city.trim().slice(0, 80) || 'Lima Metropolitana';
  const cleanDistrict = params.district.trim().slice(0, 80);

  if (cleanStreet.length < 3) {
    throw new Error('Ingresa el nombre de la avenida o calle.');
  }
  if (cleanDesc.length < 10) {
    throw new Error('Describe el daño con al menos 10 caracteres.');
  }
  if (!params.photos.length || params.photos.length > 3) {
    throw new Error('Adjunta entre 1 y 3 fotografías.');
  }

  const reportId = `BCH-${Date.now().toString().slice(-6)}`;
  const dispatchId = makeDocId('DSP');
  const robotCode = generateUniqueRobotCode(params.existingRobotCodes || []);
  const destLat = Number(params.lat);
  const destLng = Number(params.lng);
  const distanceKm = Number(
    haversineKm(HQ_DEMO_ORIGIN, { lat: destLat, lng: destLng }).toFixed(2)
  );
  const goal = calculateEstimatedRepairCost({
    type: params.type,
    size: params.size,
    district: cleanDistrict,
    distanceKm,
  });
  const etaMinutes = estimateBachecitoEtaMinutes(distanceKm);
  const damageLabel = DAMAGE_META[params.type].label;
  const scheduledSendAtMs = Date.now() + DISPATCH_DELAY_MS;

  const emailSubject = `${robotCode} ya fue enviado · Verificación de ${damageLabel} (${reportId})`;
  const emailBody = `Hola ${params.profile.name}, la unidad ${robotCode} de nuestra flota de más de 1,000 robots BACHECITO ya fue enviada desde nuestras instalaciones en Cercado de Lima hacia ${cleanStreet}, ${cleanDistrict} para verificar el daño (${damageLabel}, tamaño ${params.size.toLowerCase()}). Adjuntamos el video grabado en vivo por la cámara de ${robotCode} durante su recorrido.`;

  const batch = writeBatch(db);
  batch.set(doc(db, 'reports', reportId), {
    id: reportId,
    type: params.type,
    size: params.size,
    distanceKm,
    robotCode,
    street: cleanStreet,
    district: cleanDistrict,
    city: cleanCity,
    description: cleanDesc,
    urgency: params.urgency,
    lat: destLat,
    lng: destLng,
    photo: params.photos[0],
    photos: params.photos.slice(0, 3),
    ownerId: params.profile.uid,
    reporter: params.profile.name.slice(0, 80),
    publicName: params.profile.publicName,
    goal,
    raised: 0,
    status: 'Recibido',
    demo: false,
    visibility: 'public',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'dispatches', dispatchId), {
    id: dispatchId,
    reportId,
    robotCode,
    userId: params.profile.uid,
    userName: params.profile.name.slice(0, 80),
    userEmail: params.profile.email.slice(0, 160),
    damageType: params.type,
    street: cleanStreet,
    district: cleanDistrict,
    originLat: HQ_DEMO_ORIGIN.lat,
    originLng: HQ_DEMO_ORIGIN.lng,
    destLat,
    destLng,
    distanceKm,
    etaMinutes,
    status: 'programado',
    emailDelivery: 'pendiente',
    emailSubject: emailSubject.slice(0, 180),
    emailBody: emailBody.slice(0, 800),
    scheduledSendAtMs,
    sentAtMs: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const adminNotifId = makeDocId('NTF');
  batch.set(doc(db, 'notifications', adminNotifId), {
    id: adminNotifId,
    recipientId: 'admins',
    title: `Nuevo reporte · ${robotCode} asignado`,
    body: `${params.profile.name} (${params.profile.email}) registró ${damageLabel} (${params.size}) en ${cleanStreet} (${cleanDistrict}). Unidad ${robotCode} asignada; correo programado en 3 minutos.`,
    reportId,
    read: false,
    readBy: [],
    createdBy: params.profile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const userNotifId = makeDocId('NTF');
  batch.set(doc(db, 'notifications', userNotifId), {
    id: userNotifId,
    recipientId: params.profile.uid,
    title: `Robot ${robotCode} asignado en camino`,
    body: `La unidad ${robotCode} (de nuestra flota de +1,000 BACHECITOs) ya va en ruta hacia ${cleanStreet}, ${cleanDistrict} para verificar ${damageLabel}. En 3 minutos recibirás correo y video en ${params.profile.email}.`,
    reportId,
    read: false,
    readBy: [],
    createdBy: params.profile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const actId = makeDocId('ACT');
  batch.set(doc(db, 'activity', actId), {
    id: actId,
    type: 'report',
    text: `Reportó ${damageLabel} (${reportId}, ${params.size}) en ${cleanStreet}, ${cleanDistrict}. Robot asignado: ${robotCode}.`,
    userName: params.profile.name.slice(0, 80),
    userEmail: params.profile.email.slice(0, 160),
    userId: params.profile.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }

  return { reportId, robotCode };
}

export async function finalizeBachecitoDispatch(params: {
  dispatch: BachecitoDispatch;
  actorProfile: UserProfile;
  videoBase64?: string;
}): Promise<DispatchEmailDelivery> {
  let emailDelivery: DispatchEmailDelivery = 'bandeja_bache';
  const robotCode = params.dispatch.robotCode || 'BACHECITO-0001';

  try {
    const resp = await fetch('/api/bachecito/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: params.dispatch.userEmail,
        subject: params.dispatch.emailSubject,
        body: params.dispatch.emailBody,
        reportId: params.dispatch.reportId,
        robotCode,
        street: params.dispatch.street,
        district: params.dispatch.district,
        damageLabel: DAMAGE_META[params.dispatch.damageType].label,
        distanceKm: params.dispatch.distanceKm,
        videoBase64: params.videoBase64,
        videoMimeType: 'video/webm',
      }),
    });
    if (resp.ok) {
      const json = (await resp.json()) as { deliveredExternally?: boolean };
      emailDelivery = json.deliveredExternally ? 'smtp_enviado' : 'bandeja_bache';
    }
  } catch {
    emailDelivery = 'bandeja_bache';
  }

  const nowMs = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'dispatches', params.dispatch.id), {
    status: 'enviado',
    emailDelivery,
    sentAtMs: nowMs,
    updatedAt: serverTimestamp(),
  });

  const userNotifId = makeDocId('NTF');
  batch.set(doc(db, 'notifications', userNotifId), {
    id: userNotifId,
    recipientId: params.dispatch.userId,
    title: `${robotCode} ya salió · Correo y video enviados`,
    body: `Enviado a ${params.dispatch.userEmail}: la unidad ${robotCode} ya fue despachada hacia ${params.dispatch.street} (${params.dispatch.district}) con cámara en vivo (${params.dispatch.reportId}).`,
    reportId: params.dispatch.reportId,
    read: false,
    readBy: [],
    createdBy: params.actorProfile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const adminNotifId = makeDocId('NTF');
  batch.set(doc(db, 'notifications', adminNotifId), {
    id: adminNotifId,
    recipientId: 'admins',
    title: `Correo y video de ${robotCode} enviados`,
    body: `Se envió verificación + video en vivo de ${robotCode} a ${params.dispatch.userEmail} para ${params.dispatch.reportId} (${params.dispatch.district}).`,
    reportId: params.dispatch.reportId,
    read: false,
    readBy: [],
    createdBy: params.actorProfile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const actId = makeDocId('ACT');
  batch.set(doc(db, 'activity', actId), {
    id: actId,
    type: 'email',
    text: `Correo + video en vivo de ${robotCode} enviado a ${params.dispatch.userEmail} (${params.dispatch.reportId}).`,
    userName: params.dispatch.userName.slice(0, 80),
    userEmail: params.dispatch.userEmail.slice(0, 160),
    userId: params.actorProfile.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `dispatches/${params.dispatch.id}`);
  }

  return emailDelivery;
}

export async function submitReportDonation(params: {
  profile: UserProfile;
  reportId: string;
  amount: number;
  cardLast4: string;
  paymentMethod?: PaymentMethod;
}): Promise<{ appliedAmount: number; reference: string }> {
  const donationId = makeDocId('DON');
  const method = params.paymentMethod || 'Tarjeta';
  const reference = `PAG-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const cleanLast4 = params.cardLast4.replace(/\D/g, '').slice(-4).padStart(4, '1');
  let appliedAmount = 0;

  try {
    await runTransaction(db, async (tx) => {
      const reportRef = doc(db, 'reports', params.reportId);
      const snap = await tx.get(reportRef);
      if (!snap.exists()) {
        throw new Error('El reporte seleccionado ya no existe.');
      }
      const data = snap.data();
      if (data.status === 'Resuelto') {
        throw new Error('Este reporte ya figura como resuelto.');
      }
      const remaining = Number(data.goal) - Number(data.raised);
      appliedAmount = Math.min(Math.floor(params.amount), remaining);
      if (!(appliedAmount > 0)) {
        throw new Error('La meta de este reporte ya fue alcanzada.');
      }

      tx.update(reportRef, {
        raised: Number(data.raised) + appliedAmount,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'donations', donationId), {
        id: donationId,
        reportId: params.reportId,
        amount: appliedAmount,
        userId: params.profile.uid,
        userName: params.profile.name.slice(0, 80),
        cardLast4: cleanLast4,
        paymentMethod: method,
        reference,
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (err instanceof Error && !err.message.includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `donations/${donationId}`);
  }

  const batch = writeBatch(db);
  const adminNotifId = makeDocId('NTF');
  batch.set(doc(db, 'notifications', adminNotifId), {
    id: adminNotifId,
    recipientId: 'admins',
    title: 'Aporte ciudadano registrado',
    body: `${params.profile.name} (${params.profile.email}) aportó ${formatMoney(appliedAmount)} por ${method} a ${params.reportId}.`,
    reportId: params.reportId,
    read: false,
    readBy: [],
    createdBy: params.profile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const userNotifId = makeDocId('NTF');
  batch.set(doc(db, 'notifications', userNotifId), {
    id: userNotifId,
    recipientId: params.profile.uid,
    title: 'Aporte registrado',
    body: `Se registró tu aporte de ${formatMoney(appliedAmount)} (${method}) para ${params.reportId}.`,
    reportId: params.reportId,
    read: false,
    readBy: [],
    createdBy: params.profile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const actId = makeDocId('ACT');
  batch.set(doc(db, 'activity', actId), {
    id: actId,
    type: 'donation',
    text: `Aporte de ${formatMoney(appliedAmount)} (${method}) al reporte ${params.reportId}`,
    userName: params.profile.name.slice(0, 80),
    userEmail: params.profile.email.slice(0, 160),
    userId: params.profile.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'notifications');
  }

  return { appliedAmount, reference };
}

export async function triggerBachecitoDemoAlert(profile: UserProfile): Promise<void> {
  const notifId = makeDocId('NTF');
  const actId = makeDocId('ACT');
  const batch = writeBatch(db);

  batch.set(doc(db, 'notifications', notifId), {
    id: notifId,
    recipientId: profile.uid,
    title: 'BACHECITO · verificación en ruta',
    body: `Simulación cercana a ${profile.district}: cámara en vivo verificando estado de la vía pública.`,
    reportId: '',
    read: false,
    readBy: [],
    createdBy: profile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'activity', actId), {
    id: actId,
    type: 'dispatch',
    text: `Solicitó simulación de verificación de BACHECITO en ${profile.district}.`,
    userName: profile.name.slice(0, 80),
    userEmail: profile.email.slice(0, 160),
    userId: profile.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${notifId}`);
  }
}

export async function markNotificationAsRead(
  notification: BacheNotification,
  profile: UserProfile
): Promise<void> {
  const path = `notifications/${notification.id}`;
  try {
    if (notification.recipientId === 'admins') {
      const nextReadBy = Array.from(new Set([...notification.readBy, profile.email])).slice(0, 20);
      await updateDoc(doc(db, 'notifications', notification.id), {
        readBy: nextReadBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'notifications', notification.id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateReportStatus(params: {
  adminProfile: UserProfile;
  report: CivicReport;
  nextStatus: ReportStatus;
}): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'reports', params.report.id), {
    status: params.nextStatus,
    updatedAt: serverTimestamp(),
  });

  if (params.report.ownerId && !params.report.demo) {
    const notifId = makeDocId('NTF');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientId: params.report.ownerId,
      title: 'Estado actualizado',
      body: `${params.report.id} (${params.report.street}) ahora figura como "${params.nextStatus}".`,
      reportId: params.report.id,
      read: false,
      readBy: [],
      createdBy: params.adminProfile.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const actId = makeDocId('ACT');
  batch.set(doc(db, 'activity', actId), {
    id: actId,
    type: 'status',
    text: `Administradora ${params.adminProfile.name} actualizó ${params.report.id} a ${params.nextStatus}`,
    userName: params.adminProfile.name.slice(0, 80),
    userEmail: params.adminProfile.email.slice(0, 160),
    userId: params.adminProfile.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${params.report.id}`);
  }
}

export async function adminClearAllReportsAndDonations(adminProfile: UserProfile): Promise<void> {
  try {
    const [reportsSnap, donationsSnap, dispatchesSnap] = await Promise.all([
      getDocs(collection(db, 'reports')),
      getDocs(collection(db, 'donations')),
      getDocs(collection(db, 'dispatches')),
    ]);

    for (const d of reportsSnap.docs) {
      await deleteDoc(doc(db, 'reports', d.id));
    }
    for (const d of donationsSnap.docs) {
      await deleteDoc(doc(db, 'donations', d.id));
    }
    for (const d of dispatchesSnap.docs) {
      await deleteDoc(doc(db, 'dispatches', d.id));
    }

    const actId = makeDocId('ACT');
    await setDoc(doc(db, 'activity', actId), {
      id: actId,
      type: 'reset',
      text: `Administradora ${adminProfile.name} limpió reportes, aportes y envíos de prueba.`,
      userName: adminProfile.name.slice(0, 80),
      userEmail: adminProfile.email.slice(0, 160),
      userId: adminProfile.uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'reports');
  }
}

export function mapUserProfileDoc(uid: string, raw: Record<string, unknown>): UserProfile {
  return {
    uid,
    name: String(raw.name || 'Ciudadano'),
    email: String(raw.email || ''),
    city: String(raw.city || 'Lima Metropolitana'),
    district: String(raw.district || 'Miraflores'),
    publicName: raw.publicName !== false,
    avatar: typeof raw.avatar === 'string' ? raw.avatar : undefined,
    role: raw.role === 'admin' ? 'admin' : 'user',
    createdAtMs: tsToMs(raw.createdAt),
  };
}

export function mapReportDoc(id: string, raw: Record<string, unknown>): CivicReport {
  const photosRaw = Array.isArray(raw.photos)
    ? raw.photos.filter((x): x is string => typeof x === 'string')
    : [];
  const photo = typeof raw.photo === 'string' ? raw.photo : photosRaw[0] || '';
  const lat = Number(raw.lat || -12.08);
  const lng = Number(raw.lng || -77.035);
  const size: DamageSize =
    raw.size === 'Pequeño' || raw.size === 'Grande' ? raw.size : 'Mediano';
  const distanceKm =
    typeof raw.distanceKm === 'number' && raw.distanceKm >= 0
      ? raw.distanceKm
      : Number(haversineKm(HQ_DEMO_ORIGIN, { lat, lng }).toFixed(2));
  return {
    id,
    type: (raw.type as DamageKind) || 'bache',
    size,
    distanceKm,
    robotCode: typeof raw.robotCode === 'string' ? raw.robotCode : undefined,
    street: String(raw.street || ''),
    district: String(raw.district || ''),
    city: String(raw.city || 'Lima Metropolitana'),
    description: String(raw.description || ''),
    urgency: (raw.urgency as UrgencyLevel) || 'Media',
    lat,
    lng,
    photo,
    photos: photosRaw.length ? photosRaw : photo ? [photo] : [],
    ownerId: String(raw.ownerId || ''),
    reporter: raw.publicName === false ? 'Vecino/a de BACHE' : String(raw.reporter || 'Ciudadano'),
    publicName: raw.publicName !== false,
    goal: Number(raw.goal || 1000),
    raised: Number(raw.raised || 0),
    status: (raw.status as ReportStatus) || 'Recibido',
    demo: Boolean(raw.demo),
    visibility: 'public',
    createdAtMs: tsToMs(raw.createdAt),
    updatedAtMs: tsToMs(raw.updatedAt),
  };
}

export function mapDonationDoc(id: string, raw: Record<string, unknown>): DonationRecord {
  const pm = raw.paymentMethod;
  const paymentMethod: PaymentMethod | undefined =
    pm === 'Tarjeta' || pm === 'Yape' || pm === 'Plin' || pm === 'PagoEfectivo'
      ? pm
      : undefined;
  return {
    id,
    reportId: String(raw.reportId || ''),
    amount: Number(raw.amount || 0),
    userId: String(raw.userId || ''),
    userName: String(raw.userName || ''),
    cardLast4: String(raw.cardLast4 || '1111'),
    paymentMethod,
    reference: String(raw.reference || ''),
    createdAtMs: tsToMs(raw.createdAt),
  };
}

export function mapDispatchDoc(id: string, raw: Record<string, unknown>): BachecitoDispatch {
  return {
    id,
    reportId: String(raw.reportId || ''),
    robotCode: typeof raw.robotCode === 'string' && raw.robotCode ? raw.robotCode : 'BACHECITO-0001',
    userId: String(raw.userId || ''),
    userName: String(raw.userName || ''),
    userEmail: String(raw.userEmail || ''),
    damageType: (raw.damageType as DamageKind) || 'bache',
    street: String(raw.street || ''),
    district: String(raw.district || ''),
    originLat: Number(raw.originLat ?? HQ_DEMO_ORIGIN.lat),
    originLng: Number(raw.originLng ?? HQ_DEMO_ORIGIN.lng),
    destLat: Number(raw.destLat ?? -12.08),
    destLng: Number(raw.destLng ?? -77.035),
    distanceKm: Number(raw.distanceKm || 0),
    etaMinutes: Number(raw.etaMinutes || 3),
    status: raw.status === 'enviado' ? 'enviado' : 'programado',
    emailDelivery:
      raw.emailDelivery === 'smtp_enviado'
        ? 'smtp_enviado'
        : raw.emailDelivery === 'bandeja_bache'
          ? 'bandeja_bache'
          : 'pendiente',
    emailSubject: String(raw.emailSubject || ''),
    emailBody: String(raw.emailBody || ''),
    scheduledSendAtMs: Number(raw.scheduledSendAtMs || Date.now()),
    sentAtMs: Number(raw.sentAtMs || 0),
    createdAtMs: tsToMs(raw.createdAt),
  };
}

export function mapNotificationDoc(
  id: string,
  raw: Record<string, unknown>,
  viewerEmail: string
): BacheNotification {
  const recipientId = String(raw.recipientId || '');
  const readBy = Array.isArray(raw.readBy)
    ? raw.readBy.filter((x): x is string => typeof x === 'string')
    : [];
  const isRead =
    recipientId === 'admins' ? readBy.includes(viewerEmail) : Boolean(raw.read);

  return {
    id,
    recipientId,
    title: String(raw.title || ''),
    body: String(raw.body || ''),
    reportId: String(raw.reportId || ''),
    read: isRead,
    readBy,
    createdBy: String(raw.createdBy || ''),
    createdAtMs: tsToMs(raw.createdAt),
  };
}

export function mapActivityDoc(id: string, raw: Record<string, unknown>): ActivityEvent {
  return {
    id,
    type: (raw.type as ActivityEvent['type']) || 'report',
    text: String(raw.text || ''),
    userName: String(raw.userName || ''),
    userEmail: typeof raw.userEmail === 'string' ? raw.userEmail : undefined,
    userId: String(raw.userId || ''),
    createdAtMs: tsToMs(raw.createdAt),
  };
}

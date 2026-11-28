export type DamageKind = 'bache' | 'ciclovia' | 'rampa' | 'vereda';

export type DamageSize = 'Pequeño' | 'Mediano' | 'Grande';

export type PaymentMethod = 'Tarjeta' | 'Yape' | 'Plin' | 'PagoEfectivo';

export type ReportStatus =
  | 'Recibido'
  | 'En validación'
  | 'Campaña abierta'
  | 'En evaluación técnica'
  | 'En ejecución'
  | 'Resuelto';

export type UrgencyLevel = 'Baja' | 'Media' | 'Alta';

export type AppView =
  | 'inicio'
  | 'reportar'
  | 'donaciones'
  | 'bachecito'
  | 'perfil';

export interface AdminAccountConfig {
  id: 'emma' | 'mia' | 'carolina' | 'michaela';
  name: string;
  email: string;
  accessKeyHash: string;
  roleTitle: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  city: string;
  district: string;
  publicName: boolean;
  avatar?: string;
  role: 'user' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs?: number;
}

export interface PublicDirectoryEntry {
  uid: string;
  district: string;
  visibility: 'public';
  createdAt?: unknown;
}

export interface CivicReport {
  id: string;
  type: DamageKind;
  street: string;
  district: string;
  city: string;
  description: string;
  urgency: UrgencyLevel;
  size?: DamageSize;
  distanceKm?: number;
  robotCode?: string;
  lat: number;
  lng: number;
  photo: string;
  photos: string[];
  ownerId: string;
  reporter: string;
  publicName: boolean;
  goal: number;
  raised: number;
  status: ReportStatus;
  demo: boolean;
  visibility: 'public';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DonationRecord {
  id: string;
  reportId: string;
  amount: number;
  userId: string;
  userName: string;
  cardLast4: string;
  paymentMethod?: PaymentMethod;
  reference: string;
  createdAtMs: number;
}

export type DispatchStatus = 'programado' | 'enviado';
export type DispatchEmailDelivery = 'pendiente' | 'smtp_enviado' | 'bandeja_bache';

export interface BachecitoDispatch {
  id: string;
  reportId: string;
  robotCode: string;
  userId: string;
  userName: string;
  userEmail: string;
  damageType: DamageKind;
  street: string;
  district: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  distanceKm: number;
  etaMinutes: number;
  status: DispatchStatus;
  emailDelivery: DispatchEmailDelivery;
  emailSubject: string;
  emailBody: string;
  scheduledSendAtMs: number;
  sentAtMs: number;
  createdAtMs: number;
}

export interface BacheNotification {
  id: string;
  recipientId: string;
  title: string;
  body: string;
  reportId: string;
  read: boolean;
  readBy: string[];
  createdBy: string;
  createdAtMs: number;
}

export interface ActivityEvent {
  id: string;
  type:
    | 'report'
    | 'donation'
    | 'status'
    | 'user'
    | 'login'
    | 'profile'
    | 'reset'
    | 'dispatch'
    | 'email';
  text: string;
  userName: string;
  userEmail?: string;
  userId: string;
  createdAtMs: number;
}

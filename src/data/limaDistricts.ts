import type {
  AdminAccountConfig,
  DamageKind,
  DamageSize,
  ReportStatus,
  UrgencyLevel,
} from '../types/bache';

/**
 * 4 cuentas exclusivas de administradoras que funcionan dentro de BACHE.
 */
export const BACHE_ADMIN_ACCOUNTS: AdminAccountConfig[] = [
  {
    id: 'emma',
    name: 'Emma',
    email: 'emma.bache@gmail.com',
    accessKeyHash: 'c8e67f1de18928b37b8873f384c3ed76cbc75fae7f1391b2e29998930b77c403',
    roleTitle: 'Administradora General',
  },
  {
    id: 'mia',
    name: 'Mia',
    email: 'mia.bache@gmail.com',
    accessKeyHash: '23b87222332d913a7bb3e00f45702ee8133357756202dd5ee8035eac29d6dffb',
    roleTitle: 'Supervisión Operativa',
  },
  {
    id: 'carolina',
    name: 'Carolina',
    email: 'carolina.bache@gmail.com',
    accessKeyHash: '5aadd8a2483cf641b041fe158129bd2341c53e14bf680e46847f0983f57cbba8',
    roleTitle: 'Validación de Campo',
  },
  {
    id: 'michaela',
    name: 'Michaela',
    email: 'michaela.bache@gmail.com',
    accessKeyHash: '3c286eaac19eea132bd28390954ff941fc4ef564e9882a28cf8a56eeab1baa53',
    roleTitle: 'Coordinación BACHECITO',
  },
];

export const BACHE_ADMIN_EMAILS = new Set<string>(
  BACHE_ADMIN_ACCOUNTS.map((a) => a.email.toLowerCase())
);

export function findAdminConfigByEmail(email?: string | null): AdminAccountConfig | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  return BACHE_ADMIN_ACCOUNTS.find((a) => a.email.toLowerCase() === normalized) || null;
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return BACHE_ADMIN_EMAILS.has(email.trim().toLowerCase());
}

export const DISPATCH_DELAY_MS = 3 * 60 * 1000; // 3 minutos exactos
export const BACHECITO_FLEET_SIZE = 1250; // Flota operativa de más de 1,000 robots en Lima

export const LIMA_DISTRICTS: Record<string, { lat: number; lng: number }> = {
  'Ancón': { lat: -11.776, lng: -77.171 },
  'Ate': { lat: -12.024, lng: -76.926 },
  'Barranco': { lat: -12.151, lng: -77.02 },
  'Breña': { lat: -12.058, lng: -77.052 },
  'Carabayllo': { lat: -11.889, lng: -77.036 },
  'Chaclacayo': { lat: -11.976, lng: -76.768 },
  'Chorrillos': { lat: -12.173, lng: -77.006 },
  'Cieneguilla': { lat: -12.089, lng: -76.771 },
  'Comas': { lat: -11.936, lng: -77.058 },
  'El Agustino': { lat: -12.041, lng: -77.005 },
  'Independencia': { lat: -11.989, lng: -77.046 },
  'Jesús María': { lat: -12.071, lng: -77.046 },
  'La Molina': { lat: -12.082, lng: -76.943 },
  'La Victoria': { lat: -12.065, lng: -77.021 },
  'Lima': { lat: -12.046, lng: -77.043 },
  'Lince': { lat: -12.084, lng: -77.035 },
  'Los Olivos': { lat: -11.973, lng: -77.073 },
  'Lurigancho-Chosica': { lat: -11.934, lng: -76.695 },
  'Lurín': { lat: -12.276, lng: -76.872 },
  'Magdalena del Mar': { lat: -12.097, lng: -77.071 },
  'Miraflores': { lat: -12.121, lng: -77.03 },
  'Pachacámac': { lat: -12.228, lng: -76.865 },
  'Pucusana': { lat: -12.482, lng: -76.798 },
  'Pueblo Libre': { lat: -12.078, lng: -77.063 },
  'Puente Piedra': { lat: -11.865, lng: -77.074 },
  'Punta Hermosa': { lat: -12.337, lng: -76.825 },
  'Punta Negra': { lat: -12.366, lng: -76.802 },
  'Rímac': { lat: -12.026, lng: -77.038 },
  'San Bartolo': { lat: -12.39, lng: -76.779 },
  'San Borja': { lat: -12.096, lng: -76.998 },
  'San Isidro': { lat: -12.101, lng: -77.034 },
  'San Juan de Lurigancho': { lat: -11.995, lng: -77.001 },
  'San Juan de Miraflores': { lat: -12.16, lng: -76.97 },
  'San Luis': { lat: -12.074, lng: -76.998 },
  'San Martín de Porres': { lat: -12.014, lng: -77.079 },
  'San Miguel': { lat: -12.076, lng: -77.086 },
  'Santa Anita': { lat: -12.045, lng: -76.97 },
  'Santa María del Mar': { lat: -12.406, lng: -76.774 },
  'Santa Rosa': { lat: -11.801, lng: -77.171 },
  'Santiago de Surco': { lat: -12.138, lng: -76.995 },
  'Surquillo': { lat: -12.114, lng: -77.012 },
  'Villa El Salvador': { lat: -12.214, lng: -76.944 },
  'Villa María del Triunfo': { lat: -12.168, lng: -76.929 },
};

export const SORTED_DISTRICT_NAMES = Object.keys(LIMA_DISTRICTS).sort((a, b) =>
  a.localeCompare(b, 'es')
);

export const LIMA_CENTER = { lat: -12.075, lng: -77.035 };
export const PERU_CENTER = { lat: -9.7, lng: -75.5 };
export const HQ_DEMO_ORIGIN = { lat: -12.0464, lng: -77.0428 };

export function centerOfDistrict(district?: string): { lat: number; lng: number } {
  if (!district) return LIMA_CENTER;
  return LIMA_DISTRICTS[district] ?? LIMA_CENTER;
}

export const DAMAGE_META: Record<
  DamageKind,
  { label: string; short: string; color: string; border: string; glyph: string; defaultGoal: number }
> = {
  bache: {
    label: 'Bache en pista',
    short: 'Bache',
    color: '#DC2626',
    border: '#991B1B',
    glyph: '!',
    defaultGoal: 1250,
  },
  ciclovia: {
    label: 'Ciclovía rota',
    short: 'Ciclovía rota',
    color: '#EA580C',
    border: '#9A3412',
    glyph: 'C',
    defaultGoal: 1580,
  },
  rampa: {
    label: 'Rampa dañada',
    short: 'Rampa dañada',
    color: '#D97706',
    border: '#92400E',
    glyph: 'R',
    defaultGoal: 980,
  },
  vereda: {
    label: 'Vereda en mal estado',
    short: 'Vereda dañada',
    color: '#475569',
    border: '#1E293B',
    glyph: 'V',
    defaultGoal: 860,
  },
};

export const DAMAGE_SIZE_OPTIONS: Array<{
  value: DamageSize;
  label: string;
  areaHint: string;
  multiplier: number;
}> = [
  { value: 'Pequeño', label: 'Pequeño', areaHint: 'Hasta 0.5 m²', multiplier: 0.78 },
  { value: 'Mediano', label: 'Mediano', areaHint: '0.5 a 1.5 m²', multiplier: 1.0 },
  { value: 'Grande', label: 'Grande', areaHint: 'Más de 1.5 m²', multiplier: 1.58 },
];

const OUTER_DISTRICTS = new Set([
  'Ancón',
  'Carabayllo',
  'Chaclacayo',
  'Cieneguilla',
  'Lurigancho-Chosica',
  'Lurín',
  'Pachacámac',
  'Pucusana',
  'Puente Piedra',
  'Punta Hermosa',
  'Punta Negra',
  'San Bartolo',
  'Santa María del Mar',
  'Santa Rosa',
  'Villa El Salvador',
  'Villa María del Triunfo',
]);

export function getDistrictCostFactor(district: string): number {
  if (OUTER_DISTRICTS.has(district)) return 1.22;
  if (['San Isidro', 'Miraflores', 'La Molina', 'Santiago de Surco', 'San Borja'].includes(district)) {
    return 1.12;
  }
  return 1.0;
}

export function calculateEstimatedRepairCost(params: {
  type: DamageKind;
  size: DamageSize;
  district: string;
  distanceKm: number;
}): number {
  const base = DAMAGE_META[params.type]?.defaultGoal ?? 1000;
  const sizeMult =
    DAMAGE_SIZE_OPTIONS.find((s) => s.value === params.size)?.multiplier ?? 1.0;
  const districtFactor = getDistrictCostFactor(params.district);
  const mobilizationFee = Math.min(900, Math.max(40, params.distanceKm * 18));
  const raw = base * sizeMult * districtFactor + mobilizationFee;
  return Math.max(250, Math.min(25000, Math.round(raw / 10) * 10));
}

export function generateUniqueRobotCode(existingCodes: string[] = []): string {
  const used = new Set(existingCodes.map((c) => c.toUpperCase()));
  for (let i = 0; i < 40; i++) {
    const num = Math.floor(1 + Math.random() * BACHECITO_FLEET_SIZE);
    const code = `BACHECITO-${String(num).padStart(4, '0')}`;
    if (!used.has(code)) return code;
  }
  const fallbackNum = (Date.now() % BACHECITO_FLEET_SIZE) + 1;
  return `BACHECITO-${String(fallbackNum).padStart(4, '0')}`;
}

export const REPORT_STAGE_STEPS = [
  'Registrado',
  'Verificación',
  'Recaudación',
  'Reparado',
] as const;

export function getReportStageIndex(status: ReportStatus, raised: number, goal: number): number {
  if (status === 'Resuelto') return 3;
  if (status === 'Campaña abierta' || status === 'En ejecución' || raised > 0 || raised >= goal) {
    return 2;
  }
  if (status === 'En validación' || status === 'En evaluación técnica') {
    return 1;
  }
  return 0;
}

export const REPORT_STATUSES: ReportStatus[] = [
  'Recibido',
  'En validación',
  'Campaña abierta',
  'En evaluación técnica',
  'En ejecución',
  'Resuelto',
];

export const URGENCY_LEVELS: UrgencyLevel[] = ['Baja', 'Media', 'Alta'];

export function formatMoney(amount: number): string {
  return `S/ ${Number(amount || 0).toLocaleString('es-PE')}`;
}

export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('es-PE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const q =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(q));
}

export function estimateBachecitoEtaMinutes(distanceKm: number): number {
  return Math.max(2, Math.min(90, Math.round((distanceKm / 38) * 60 + 2)));
}

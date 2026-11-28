import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  BACHE_ADMIN_ACCOUNTS,
  SORTED_DISTRICT_NAMES,
  findAdminConfigByEmail,
} from '../data/limaDistricts';
import { auth, googleProvider } from '../firebase';
import { createCitizenProfile } from '../services/bacheStore';
import type { UserProfile } from '../types/bache';

const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/automatic-geography-gbpf3/authentication/providers';

function sha256HexSync(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H)
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

interface LoginViewProps {
  pendingGoogleUser: User | null;
  onProfileCreated: (profile: UserProfile) => void;
}

export function LoginView({ pendingGoogleUser, onProfileCreated }: LoginViewProps) {
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [name, setName] = useState(pendingGoogleUser?.displayName || '');
  const [district, setDistrict] = useState('Miraflores');
  const [publicName, setPublicName] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState(BACHE_ADMIN_ACCOUNTS[0].email);
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [needsConsoleEnableHint, setNeedsConsoleEnableHint] = useState(false);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Cerraste la ventana de Google antes de completar el ingreso.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Tu navegador bloqueó la ventana emergente. Habilita las ventanas emergentes para continuar.');
      } else {
        setAuthError(
          err instanceof Error
            ? `No se pudo iniciar sesión con Google: ${err.message}`
            : 'No se pudo iniciar sesión con Google.'
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminCredentialLogin = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setAdminError('');
    setNeedsConsoleEnableHint(false);

    const normalized = adminEmail.trim().toLowerCase();
    const matched = BACHE_ADMIN_ACCOUNTS.find((a) => a.email.toLowerCase() === normalized);
    if (!matched) {
      setAdminError(
        'Correo no autorizado. Usa una de las 4 cuentas administrativas de BACHE (Emma, Mia, Carolina o Michaela).'
      );
      return;
    }

    const enteredPassword = adminPassword.trim();
    if (!enteredPassword || sha256HexSync(enteredPassword) !== matched.accessKeyHash) {
      setAdminError(`Contraseña incorrecta para ${matched.name}.`);
      return;
    }

    setAdminLoading(true);
    try {
      await signInWithEmailAndPassword(auth, matched.email, enteredPassword);
      setAdminPassword('');
      setAdminModalOpen(false);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
        try {
          await createUserWithEmailAndPassword(auth, matched.email, enteredPassword);
          setAdminPassword('');
          setAdminModalOpen(false);
          return;
        } catch (createErr) {
          const createCode = (createErr as { code?: string })?.code || '';
          if (createCode === 'auth/operation-not-allowed') {
            setNeedsConsoleEnableHint(true);
            setAdminError(
              'Falta activar el acceso con Correo y Contraseña en Firebase Authentication.'
            );
          } else if (createCode === 'auth/email-already-in-use') {
            setAdminError(
              'La cuenta ya existe en Firebase Auth con otra contraseña. Restablécela o elimínala en Firebase Console → Authentication → Users para usar la clave actual.'
            );
          } else if (createCode === 'auth/too-many-requests') {
            setAdminError('Demasiados intentos seguidos. Espera un momento e intenta nuevamente.');
          } else {
            setAdminError(
              createErr instanceof Error
                ? createErr.message
                : 'No se pudo autenticar la cuenta administrativa.'
            );
          }
        }
      } else if (code === 'auth/operation-not-allowed') {
        setNeedsConsoleEnableHint(true);
        setAdminError(
          'Falta activar el acceso con Correo y Contraseña en Firebase Authentication.'
        );
      } else if (code === 'auth/too-many-requests') {
        setAdminError('Demasiados intentos seguidos. Espera un momento e intenta nuevamente.');
      } else {
        setAdminError(
          err instanceof Error ? err.message : 'No se pudo iniciar sesión administrativa.'
        );
      }
    } finally {
      setAdminLoading(false);
    }
  };

  const handleOnboardingSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!pendingGoogleUser) return;
    setAuthError('');
    const matchedAdmin = findAdminConfigByEmail(pendingGoogleUser.email);
    const finalName = (matchedAdmin?.name || name || pendingGoogleUser.displayName || '').trim();
    if (finalName.length < 2) {
      setAuthError('Ingresa tu nombre completo (mínimo 2 caracteres).');
      return;
    }

    setSavingProfile(true);
    try {
      const created = await createCitizenProfile({
        uid: pendingGoogleUser.uid,
        email: pendingGoogleUser.email || '',
        name: finalName,
        district,
        publicName,
      });
      onProfileCreated(created);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'No se pudo guardar tu perfil ciudadano.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.08fr_0.92fr] bg-[#EEF1F5]">
      <section className="relative overflow-hidden bg-gradient-to-br from-[#232F3E] via-[#17202B] to-[#111722] text-white px-7 py-10 sm:px-12 sm:py-14 flex flex-col justify-between min-h-[420px] lg:min-h-screen">
        <div>
          <div className="flex items-center gap-4 mb-8">
            <img
              src="/src/assets/images/regenerated_image_1795822925342.png"
              alt="BACHE"
              className="w-20 h-20 sm:w-24 sm:h-24 object-contain shrink-0 drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
            />
            <div>
              <div className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight leading-none">
                BACHE
              </div>
              <div className="text-[11px] tracking-[0.2em] text-slate-300 uppercase mt-1.5">
                Ciudades que se cuidan
              </div>
            </div>
          </div>

          <div className="text-xs font-bold tracking-[0.14em] uppercase text-[#FFCC05] mb-4">
            ODS 11 · Ciudades y comunidades sostenibles
          </div>

          <h1 className="text-4xl sm:text-5xl xl:text-6xl font-extrabold leading-[1.05] max-w-xl text-white">
            Tu ciudad mejora cuando{' '}
            <span className="text-[#FFCC05]">participas.</span>
          </h1>

          <p className="text-slate-300 text-base sm:text-lg max-w-lg mt-5 leading-relaxed">
            Reporta daños en pistas, ciclovías, rampas y veredas de Lima Metropolitana con
            geolocalización precisa y verificación de BACHECITO.
          </p>

          <div className="mt-7 grid sm:grid-cols-3 gap-3 max-w-xl text-xs text-slate-200">
            <div className="border border-white/15 bg-white/5 rounded-xl px-3.5 py-2.5">
              <div className="font-bold text-[#FFCC05]">Geolocalización</div>
              <div className="text-slate-300 mt-0.5">Mapa interactivo de Google</div>
            </div>
            <div className="border border-white/15 bg-white/5 rounded-xl px-3.5 py-2.5">
              <div className="font-bold text-[#FFCC05]">BACHECITO</div>
              <div className="text-slate-300 mt-0.5">Verificación y video en 3 min</div>
            </div>
            <div className="border border-white/15 bg-white/5 rounded-xl px-3.5 py-2.5">
              <div className="font-bold text-[#FFCC05]">Transparencia</div>
              <div className="text-slate-300 mt-0.5">Aportes y metas trazables</div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center">
          <img
            src="/assets/aistudio/file_000000001194820ea599b8c2a1f8d84e_ba9e2c94.png"
            alt="BACHECITO, dron verificador de BACHE"
            className="w-72 sm:w-80 max-h-60 object-contain drop-shadow-[0_18px_30px_rgba(0,0,0,0.5)]"
          />
          <div className="text-center mt-2">
            <div className="text-sm font-bold text-[#FFCC05]">Conoce a BACHECITO</div>
            <div className="text-xs text-slate-300">
              Tu dron verificador para una ciudad más segura y accesible.
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="h-1.5 w-full absolute bottom-0 left-0 right-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #FFCC05 0 32px, transparent 32px 62px)',
          }}
        />
      </section>

      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 sm:p-9 shadow-sm">
          <img
            src="/assets/bache/logo-mark.webp"
            alt="Logo BACHE"
            className="w-28 h-12 object-contain object-left mb-4"
          />

          {!pendingGoogleUser ? (
            <>
              <h2 className="text-2xl font-bold text-[#111722]">Ingresa a BACHE</h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Accede con tu cuenta de Google para reportar daños en Lima Metropolitana,
                apoyar reparaciones y recibir el video de verificación de BACHECITO en tu correo.
              </p>

              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleGoogleSignIn()}
                className="mt-6 w-full flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-60 text-[#111722] font-bold py-3.5 px-4 text-sm transition-colors shadow-xs cursor-pointer"
              >
                <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"
                  />
                </svg>
                {authLoading ? 'Conectando con Google...' : 'Continuar con Google'}
              </button>

              {authError && (
                <p
                  className="mt-4 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl p-3"
                  role="alert"
                >
                  {authError}
                </p>
              )}

              <div className="mt-6 pt-5 border-t border-slate-100 space-y-2.5 text-xs text-slate-600">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Autenticación segura administrada por Google y Firebase Auth. No almacenamos
                    contraseñas.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Tus reportes se vinculan a tu Gmail para enviarte la verificación de BACHECITO.
                  </span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setAdminPassword('');
                    setShowAdminPassword(false);
                    setAdminError('');
                    setNeedsConsoleEnableHint(false);
                    setAdminModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-3 h-3" />
                  Acceso equipo administrador
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={(ev) => void handleOnboardingSubmit(ev)} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                    ÚLTIMO PASO
                  </div>
                  <h2 className="text-xl font-bold text-[#111722] mt-0.5">
                    Completa tu perfil ciudadano
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cambiar cuenta
                </button>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
                Conectado como <strong className="text-[#111722]">{pendingGoogleUser.email}</strong>
              </div>

              <label className="block text-xs font-bold text-slate-700">
                Nombre visible
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(ev) => setName(ev.target.value)}
                  placeholder="Ej.: Valeria Mendoza"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#111722] focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Distrito en Lima Metropolitana
                <select
                  value={district}
                  onChange={(ev) => setDistrict(ev.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#111722] bg-white focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
                >
                  {SORTED_DISTRICT_NAMES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={publicName}
                  onChange={(ev) => setPublicName(ev.target.checked)}
                  className="rounded accent-[#FFCC05] w-4 h-4"
                />
                <span>Mostrar mi nombre en los reportes públicos</span>
              </label>

              {authError && (
                <p className="text-xs font-semibold text-red-600" role="alert">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] disabled:opacity-60 text-[#111722] font-bold py-3 px-4 text-sm transition-colors cursor-pointer"
              >
                {savingProfile ? 'Guardando perfil...' : 'Entrar a BACHE'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </section>

      {adminModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#111722]/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-login-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                  CUENTAS EXCLUSIVAS DE BACHE
                </div>
                <h3 id="admin-login-title" className="text-lg font-extrabold text-[#111722] mt-0.5">
                  Ingreso de Administradoras
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Cuentas operativas exclusivas para Emma, Mia, Carolina y Michaela.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                aria-label="Cerrar acceso administrativo"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              {BACHE_ADMIN_ACCOUNTS.map((acc) => {
                const selected = adminEmail.toLowerCase() === acc.email.toLowerCase();
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setAdminEmail(acc.email);
                      setAdminPassword('');
                      setAdminError('');
                      setNeedsConsoleEnableHint(false);
                    }}
                    className={`text-left rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#111722] border-[#111722] text-white'
                        : 'bg-slate-50 border-slate-200 text-[#111722] hover:bg-amber-50'
                    }`}
                  >
                    <div className="font-bold">{acc.name}</div>
                    <div
                      className={`text-[10px] truncate ${
                        selected ? 'text-[#FFCC05]' : 'text-slate-500'
                      }`}
                    >
                      {acc.email}
                    </div>
                  </button>
                );
              })}
            </div>

            <form onSubmit={(ev) => void handleAdminCredentialLogin(ev)} className="mt-4 space-y-3">
              <label className="block text-xs font-bold text-slate-700">
                Correo de administradora BACHE
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={adminEmail}
                  onChange={(ev) => setAdminEmail(ev.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#111722] font-mono focus:border-[#FFCC05] focus:outline-none"
                />
              </label>

              <label className="block text-xs font-bold text-slate-700">
                Contraseña privada
                <div className="relative mt-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={adminPassword}
                    onChange={(ev) => setAdminPassword(ev.target.value)}
                    placeholder="Ingresa tu contraseña privada"
                    className="w-full rounded-xl border border-slate-300 pl-8 pr-9 py-2 text-xs text-[#111722] font-mono focus:border-[#FFCC05] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((v) => !v)}
                    aria-label={showAdminPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showAdminPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </label>

              {adminError && (
                <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3 space-y-2">
                  <p>{adminError}</p>
                  {needsConsoleEnableHint && (
                    <div className="text-[11px] font-normal text-red-900 space-y-1.5">
                      <p>
                        En Firebase Console entra a{' '}
                        <strong>Authentication → Sign-in method → Correo electrónico/contraseña</strong>,
                        actívalo y guarda los cambios.
                      </p>
                      <a
                        href={FIREBASE_AUTH_PROVIDERS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-red-800 underline hover:text-red-950"
                      >
                        Abrir Firebase Authentication
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={adminLoading}
                className="w-full rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] disabled:opacity-60 text-[#111722] font-bold py-2.5 text-xs transition-colors cursor-pointer"
              >
                {adminLoading ? 'Verificando acceso...' : 'Entrar al panel central'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

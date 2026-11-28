import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Bell, LogOut, ShieldCheck } from 'lucide-react';
import { recordBachecitoFlightVideo } from './components/BachecitoCameraPlayer';
import { DonationModal } from './components/DonationModal';
import {
  LIMA_DISTRICTS,
  findAdminConfigByEmail,
  isAdminEmail,
} from './data/limaDistricts';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  createCitizenProfile,
  ensureCitizenRoleAndDirectory,
  fetchUserProfile,
  finalizeBachecitoDispatch,
  logUserSignInEvent,
  mapActivityDoc,
  mapDispatchDoc,
  mapDonationDoc,
  mapNotificationDoc,
  mapReportDoc,
  mapUserProfileDoc,
  removeAdminFromPublicDirectory,
} from './services/bacheStore';
import type {
  ActivityEvent,
  AppView,
  BacheNotification,
  BachecitoDispatch,
  CivicReport,
  DonationRecord,
  UserProfile,
} from './types/bache';
import { AdminView } from './views/AdminView';
import { BachecitoInfoView } from './views/BioInfoView';
import { DonationsView } from './views/DonationsView';
import { HomeView } from './views/HomeView';
import { LoginView } from './views/LoginView';
import { NotificationsView } from './views/NotificationsView';
import { ProfileView } from './views/ProfileView';
import { ReportView } from './views/ReportView';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface ToastItem {
  id: string;
  message: string;
  isError: boolean;
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [activeView, setActiveView] = useState<AppView>('inicio');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [highlightedReportId, setHighlightedReportId] = useState<string | null>(null);
  const [donationsSearchPreset, setDonationsSearchPreset] = useState('');
  const [donatingReport, setDonatingReport] = useState<CivicReport | null>(null);

  const [reports, setReports] = useState<CivicReport[]>([]);
  const [registeredUsersCount, setRegisteredUsersCount] = useState(0);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [dispatches, setDispatches] = useState<BachecitoDispatch[]>([]);
  const [userNotifications, setUserNotifications] = useState<BacheNotification[]>([]);
  const [adminNotifications, setAdminNotifications] = useState<BacheNotification[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const loggedSignInUidRef = useRef<string | null>(null);
  const processingDispatchIdsRef = useRef<Set<string>>(new Set());

  const pushToast = useCallback((message: string, isError = false) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, message, isError }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4800);
  }, []);

  // Listen for Google Maps Platform Demo Key quota events
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Firebase Auth state synchronization
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setNotificationsOpen(false);
        setReports([]);
        setDonations([]);
        setDispatches([]);
        setAllUsers([]);
        setUserNotifications([]);
        setAdminNotifications([]);
        setActivity([]);
        loggedSignInUidRef.current = null;
        setAuthReady(true);
        return;
      }

      try {
        let existing = await fetchUserProfile(user.uid);
        if (!existing && isAdminEmail(user.email)) {
          const matchedAdmin = findAdminConfigByEmail(user.email);
          existing = await createCitizenProfile({
            uid: user.uid,
            email: user.email || '',
            name: matchedAdmin?.name || user.displayName || 'Administradora BACHE',
            district: 'Lima',
            publicName: true,
          });
        } else if (existing) {
          if (!isAdminEmail(user.email)) {
            existing = await ensureCitizenRoleAndDirectory(existing);
          }
          if (loggedSignInUidRef.current !== user.uid) {
            loggedSignInUidRef.current = user.uid;
            void logUserSignInEvent(existing);
          }
        }

        if (existing?.role === 'admin') {
          void removeAdminFromPublicDirectory(existing.uid);
        }

        setProfile(existing);
        if (existing && existing.role === 'user') {
          setActiveView('inicio');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // Firestore real-time subscriptions
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;

    const unsubReports = onSnapshot(
      query(collection(db, 'reports'), where('visibility', '==', 'public')),
      (snap) => {
        const items = snap.docs
          .map((d) => mapReportDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setReports(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'reports');
      }
    );

    const unsubDirectory = onSnapshot(
      query(collection(db, 'publicDirectory'), where('visibility', '==', 'public')),
      (snap) => {
        setRegisteredUsersCount(snap.size);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'publicDirectory');
      }
    );

    const donationsQuery =
      profile.role === 'admin'
        ? collection(db, 'donations')
        : query(collection(db, 'donations'), where('userId', '==', firebaseUser.uid));

    const unsubDonations = onSnapshot(
      donationsQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => mapDonationDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setDonations(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'donations');
      }
    );

    const dispatchesQuery =
      profile.role === 'admin'
        ? collection(db, 'dispatches')
        : query(collection(db, 'dispatches'), where('userId', '==', firebaseUser.uid));

    const unsubDispatches = onSnapshot(
      dispatchesQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => mapDispatchDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setDispatches(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'dispatches');
      }
    );

    const unsubUserNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('recipientId', '==', firebaseUser.uid)),
      (snap) => {
        const items = snap.docs
          .map((d) =>
            mapNotificationDoc(d.id, d.data() as Record<string, unknown>, profile.email)
          )
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setUserNotifications(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );

    let unsubAdminNotifs = () => {};
    let unsubActivity = () => {};
    let unsubUsers = () => {};

    if (profile.role === 'admin') {
      unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const items = snap.docs
            .map((d) => mapUserProfileDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          setAllUsers(items);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'users');
        }
      );

      unsubAdminNotifs = onSnapshot(
        query(collection(db, 'notifications'), where('recipientId', '==', 'admins')),
        (snap) => {
          const items = snap.docs
            .map((d) =>
              mapNotificationDoc(d.id, d.data() as Record<string, unknown>, profile.email)
            )
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setAdminNotifications(items);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'notifications');
        }
      );

      unsubActivity = onSnapshot(
        collection(db, 'activity'),
        (snap) => {
          const items = snap.docs
            .map((d) => mapActivityDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setActivity(items);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'activity');
        }
      );
    }

    return () => {
      unsubReports();
      unsubDirectory();
      unsubDonations();
      unsubDispatches();
      unsubUserNotifs();
      unsubUsers();
      unsubAdminNotifs();
      unsubActivity();
    };
  }, [authReady, firebaseUser, profile]);

  // Programador automático de envío a los 3 minutos (correo + video cámara BACHECITO)
  useEffect(() => {
    if (!profile || dispatches.length === 0) return;

    const checkDueDispatches = async () => {
      const now = Date.now();
      const dueList = dispatches.filter(
        (d) =>
          d.status === 'programado' &&
          now >= d.scheduledSendAtMs &&
          !processingDispatchIdsRef.current.has(d.id) &&
          (profile.role === 'admin' || d.userId === profile.uid)
      );

      for (const d of dueList) {
        processingDispatchIdsRef.current.add(d.id);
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
          await finalizeBachecitoDispatch({
            dispatch: d,
            actorProfile: profile,
            videoBase64: recorded?.base64,
          });
          pushToast(`${d.robotCode} envió correo y video de verificación a ${d.userEmail}.`);
        } catch (err) {
          console.error('Error en despacho automático:', err);
          processingDispatchIdsRef.current.delete(d.id);
        }
      }
    };

    void checkDueDispatches();
    const timer = window.setInterval(() => {
      void checkDueDispatches();
    }, 5000);

    return () => window.clearInterval(timer);
  }, [dispatches, profile, reports, pushToast]);

  const combinedNotifications = useMemo(() => {
    const merged = [...userNotifications, ...adminNotifications];
    return merged.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [userNotifications, adminNotifications]);

  const unreadCount = useMemo(
    () => combinedNotifications.filter((n) => !n.read).length,
    [combinedNotifications]
  );

  const existingRobotCodes = useMemo(
    () => reports.map((r) => r.robotCode).filter((c): c is string => Boolean(c)),
    [reports]
  );

  const myDonations = useMemo(
    () => donations.filter((d) => d.userId === firebaseUser?.uid),
    [donations, firebaseUser?.uid]
  );

  const ownReports = useMemo(
    () => reports.filter((r) => !r.demo && r.ownerId === firebaseUser?.uid),
    [reports, firebaseUser?.uid]
  );

  const allDonationsTotal = useMemo(() => {
    if (profile?.role === 'admin') {
      return donations.reduce((acc, d) => acc + d.amount, 0);
    }
    return reports.filter((r) => !r.demo).reduce((acc, r) => acc + r.raised, 0);
  }, [profile?.role, donations, reports]);

  const handleInspectReport = useCallback((reportId: string) => {
    setDonationsSearchPreset(reportId);
    setHighlightedReportId(reportId);
    setActiveView('donaciones');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setHighlightedReportId(null), 4500);
  }, []);

  const handleNavigate = useCallback((view: AppView) => {
    if (view !== 'donaciones') {
      setDonationsSearchPreset('');
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  // Barra superior sin "Notificaciones", sin pestaña "Administrador" y con BACHECITO unificado e informativo
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'inicio', label: 'Inicio' },
    { id: 'reportar', label: 'Reportar' },
    { id: 'donaciones', label: 'Donaciones' },
    { id: 'bachecito', label: 'BACHECITO' },
  ];

  const renderQuotaBanner = () =>
    quotaExceeded ? (
      <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
        <span>
          Google Maps Platform quota reached. If you are the app owner, visit{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold text-amber-950 hover:text-amber-800"
          >
            maps developer site
          </a>{' '}
          for instructions to update your account.
        </span>
      </div>
    ) : null;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#EEF1F5] flex flex-col">
        {renderQuotaBanner()}
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white border border-slate-200 rounded-2xl px-6 py-5 flex items-center gap-3.5 shadow-xs">
            <img
              src="/assets/bache/logo-mark.webp"
              alt="BACHE"
              className="w-8 h-8 object-contain"
            />
            <span className="text-sm font-semibold text-slate-700">
              Conectando con BACHE...
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <>
        {renderQuotaBanner()}
        <LoginView
          pendingGoogleUser={firebaseUser}
          onProfileCreated={(created) => {
            setProfile(created);
            setActiveView('inicio');
            pushToast(`Bienvenido a BACHE, ${created.name.split(' ')[0]}.`);
          }}
        />
      </>
    );
  }

  const validDistrict = LIMA_DISTRICTS[profile.district] ? profile.district : 'Miraflores';

  // Consola dedicada para las 4 administradoras (sin barra ni pestaña visible para usuarios)
  if (profile.role === 'admin') {
    return (
      <APIProvider
        apiKey={MAPS_API_KEY}
        language="es"
        region="PE"
        libraries={['marker', 'places']}
      >
        <div className="min-h-screen bg-[#EEF1F5] flex flex-col">
          {renderQuotaBanner()}

          <header className="sticky top-0 z-40 bg-[#111722] text-white border-b border-slate-800">
            <div className="max-w-[1440px] mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/bache/logo-mark.webp"
                  alt="BACHE"
                  className="h-9 w-9 object-contain rounded-lg bg-white/10 p-1"
                />
                <div>
                  <div className="font-display font-extrabold text-sm tracking-tight leading-none">
                    BACHE · Control Central
                  </div>
                  <div className="text-[11px] text-[#FFCC05] mt-0.5 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    Administradora: {profile.name}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs font-mono text-slate-300">
                  {profile.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 hover:bg-white/10 text-white text-xs font-bold px-3.5 py-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cerrar sesión
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <AdminView
              profile={profile}
              reports={reports}
              donations={donations}
              dispatches={dispatches}
              citizens={allUsers}
              activity={activity}
              onInspectReport={(id) => {
                const found = reports.find((r) => r.id === id);
                if (found) pushToast(`${found.id}: ${found.street} (${found.status})`);
              }}
              onToast={pushToast}
            />
          </main>

          <div
            aria-live="polite"
            className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`pointer-events-auto rounded-xl px-4 py-3 text-xs font-semibold shadow-lg border ${
                  t.isError
                    ? 'bg-red-600 text-white border-red-700'
                    : 'bg-[#111722] text-white border-slate-700'
                }`}
              >
                {t.message}
              </div>
            ))}
          </div>
        </div>
      </APIProvider>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="es"
      region="PE"
      libraries={['marker', 'places']}
    >
      <div className="min-h-screen bg-[#EEF1F5] flex flex-col">
        {renderQuotaBanner()}

        {/* 3-Zone Top Bar */}
        <header className="sticky top-0 z-40 bg-[#000000] border-b border-slate-200">
          <div className="max-w-[1440px] mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('inicio')}
              className="flex items-center gap-2 shrink-0 cursor-pointer"
              aria-label="Ir al inicio de BACHE"
            >
              <img
                src="/assets/bache/logo-header.webp"
                alt="BACHE"
                className="h-10 w-auto object-contain"
              />
            </button>

            <nav
              aria-label="Navegación principal"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {navItems.map((item) => {
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-[#FFCC05] text-[#111722]'
                        : 'text-[#ffffff] hover:bg-white/10'
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="hidden md:block text-right">
                <div className="text-xs font-bold text-[#ffffff] leading-none">
                  {profile.name.split(' ')[0]}
                </div>
                <div className="text-[11px] text-[#ffffff] mt-0.5">{validDistrict}</div>
              </div>
              <button
                type="button"
                onClick={() => handleNavigate('perfil')}
                aria-label="Abrir configuración de perfil"
                className={`w-10 h-10 rounded-full overflow-hidden border-2 flex items-center justify-center font-extrabold text-sm cursor-pointer transition-all ${
                  activeView === 'perfil'
                    ? 'border-[#111722] ring-2 ring-[#FFCC05]'
                    : 'border-white ring-1 ring-slate-200 bg-[#FFCC05] text-[#111722]'
                }`}
              >
                {profile.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profile.name.slice(0, 1).toUpperCase()
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeView === 'inicio' && (
            <HomeView
              profile={profile}
              reports={reports}
              registeredUsers={registeredUsersCount}
              onNavigate={handleNavigate}
              onInspectReport={handleInspectReport}
            />
          )}

          {activeView === 'reportar' && (
            <ReportView
              profile={profile}
              existingRobotCodes={existingRobotCodes}
              onReportCreated={handleInspectReport}
              onToast={pushToast}
            />
          )}

          {activeView === 'donaciones' && (
            <DonationsView
              key={donationsSearchPreset || 'all'}
              profile={profile}
              reports={reports}
              allDonationsTotal={allDonationsTotal}
              myDonations={myDonations}
              registeredUsers={registeredUsersCount}
              highlightedReportId={highlightedReportId}
              initialSearch={donationsSearchPreset}
              onDonateClick={(r) => setDonatingReport(r)}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'bachecito' && <BachecitoInfoView />}

          {activeView === 'perfil' && (
            <ProfileView
              profile={profile}
              ownReports={ownReports}
              myDonations={myDonations}
              onProfileUpdated={(next) => setProfile(next)}
              onToast={pushToast}
            />
          )}
        </main>

        {/* Botón circular flotante lateral para abrir la pantalla dedicada de Notificaciones */}
        {!notificationsOpen && (
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            aria-label={`Abrir notificaciones (${unreadCount} sin leer)`}
            className="fixed right-4 bottom-20 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-40 w-14 h-14 rounded-full bg-[#111722] hover:bg-[#1B2432] text-[#FFCC05] border-2 border-[#FFCC05] shadow-xl flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
          >
            <Bell className="w-6 h-6" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full bg-red-600 text-white text-[11px] font-mono font-extrabold flex items-center justify-center border-2 border-white tabular-nums">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        )}

        {/* Pantalla dedicada exclusiva de Notificaciones */}
        {notificationsOpen && (
          <NotificationsView
            profile={profile}
            notifications={combinedNotifications}
            dispatches={dispatches}
            reports={reports}
            onClose={() => setNotificationsOpen(false)}
            onOpenReport={handleInspectReport}
            onToast={pushToast}
          />
        )}

        {/* Donation Modal */}
        <DonationModal
          report={donatingReport}
          profile={profile}
          onClose={() => setDonatingReport(null)}
          onSuccessToast={(msg) => pushToast(msg)}
        />

        {/* Toast Stack */}
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl px-4 py-3 text-xs font-semibold shadow-lg border ${
                t.isError
                  ? 'bg-red-600 text-white border-red-700'
                  : 'bg-[#111722] text-white border-slate-700'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      </div>
    </APIProvider>
  );
}

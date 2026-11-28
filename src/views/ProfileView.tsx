import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { LogOut, Save, Shield } from 'lucide-react';
import { SORTED_DISTRICT_NAMES, formatMoney } from '../data/limaDistricts';
import { auth } from '../firebase';
import { compressImageToJpeg, updateCitizenProfile } from '../services/bacheStore';
import type { CivicReport, DonationRecord, UserProfile } from '../types/bache';

interface ProfileViewProps {
  profile: UserProfile;
  ownReports: CivicReport[];
  myDonations: DonationRecord[];
  onProfileUpdated: (next: UserProfile) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

export function ProfileView({
  profile,
  ownReports,
  myDonations,
  onProfileUpdated,
  onToast,
}: ProfileViewProps) {
  const [name, setName] = useState(profile.name);
  const [city, setCity] = useState(profile.city);
  const [district, setDistrict] = useState(profile.district);
  const [publicName, setPublicName] = useState(profile.publicName);
  const [avatar, setAvatar] = useState<string | undefined>(profile.avatar);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleAvatarChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToJpeg(file);
      setAvatar(dataUrl);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'No se pudo procesar la imagen.', true);
    }
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setFeedback('');
    setSaving(true);
    try {
      await updateCitizenProfile(
        profile.uid,
        profile.email,
        { name, city, district, publicName, avatar },
        ownReports
      );
      onProfileUpdated({
        ...profile,
        name: name.trim(),
        city: city.trim(),
        district,
        publicName,
        avatar,
      });
      setFeedback('Perfil actualizado correctamente.');
      onToast('Perfil actualizado.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar tu perfil.';
      setFeedback(msg);
      onToast(msg, true);
    } finally {
      setSaving(false);
    }
  };

  const myTotal = myDonations.reduce((acc, d) => acc + d.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
          MI CUENTA
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111722] mt-1">
          Configuración del perfil
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Personaliza tu nombre visible, distrito de residencia y preferencias de privacidad.
        </p>
      </div>

      <div className="grid lg:grid-cols-[1.25fr_0.75fr] gap-6 items-start">
        <form
          onSubmit={(ev) => void handleSubmit(ev)}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
            {avatar ? (
              <img
                src={avatar}
                alt={profile.name}
                className="w-14 h-14 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#FFCC05] text-[#111722] text-xl font-extrabold flex items-center justify-center shrink-0">
                {name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-base font-bold text-[#111722] truncate">{profile.name}</div>
              <div className="text-xs text-slate-500 truncate">{profile.email}</div>
              {profile.role === 'admin' && (
                <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 mt-1">
                  <Shield className="w-3.5 h-3.5" />
                  Administradora BACHE
                </div>
              )}
            </div>
          </div>

          <label className="block text-xs font-bold text-slate-700">
            Fotografía de perfil (opcional)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(ev) => void handleAvatarChange(ev)}
              className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-slate-100 file:text-[#111722] file:font-semibold hover:file:bg-slate-200 cursor-pointer"
            />
          </label>

          <label className="block text-xs font-bold text-slate-700">
            Nombre visible
            <input
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(ev) => setName(ev.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#111722] focus:border-[#FFCC05] focus:outline-none"
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-xs font-bold text-slate-700">
              Ciudad
              <input
                required
                minLength={2}
                maxLength={80}
                value={city}
                onChange={(ev) => setCity(ev.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#111722] focus:border-[#FFCC05] focus:outline-none"
              />
            </label>

            <label className="block text-xs font-bold text-slate-700">
              Distrito
              <select
                value={district}
                onChange={(ev) => setDistrict(ev.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#111722] bg-white focus:border-[#FFCC05] focus:outline-none"
              >
                {SORTED_DISTRICT_NAMES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={publicName}
              onChange={(ev) => setPublicName(ev.target.checked)}
              className="rounded accent-[#FFCC05] w-4 h-4"
            />
            <span>Mostrar mi nombre públicamente en mis reportes</span>
          </label>

          {feedback && (
            <p className="text-xs font-semibold text-emerald-700">{feedback}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] disabled:opacity-60 text-[#111722] font-bold py-3 text-sm transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Guardando cambios...' : 'Guardar cambios'}
          </button>
        </form>

        <aside className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="text-base font-bold text-[#111722]">Actividad de tu cuenta</h2>
            <div className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Reportes propios</span>
                <strong className="font-mono tabular-nums text-[#111722]">
                  {ownReports.length}
                </strong>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Donaciones registradas</span>
                <strong className="font-mono tabular-nums text-[#111722]">
                  {myDonations.length}
                </strong>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">Importe aportado</span>
                <strong className="font-mono tabular-nums text-[#111722]">
                  {formatMoney(myTotal)}
                </strong>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-base font-bold text-[#111722]">Sesión de Google</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tu sesión está vinculada mediante Google Sign-In y Firebase Authentication.
            </p>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#111722] font-bold py-2.5 text-xs transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Cerrar sesión
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

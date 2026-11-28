import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { DAMAGE_META, formatMoney } from '../data/limaDistricts';
import { submitReportDonation } from '../services/bacheStore';
import type { CivicReport, PaymentMethod, UserProfile } from '../types/bache';

interface DonationModalProps {
  report: CivicReport | null;
  profile: UserProfile;
  onClose: () => void;
  onSuccessToast: (msg: string) => void;
}

const PRESET_AMOUNTS = [10, 20, 50, 100, 200];

const PAYMENT_TABS: Array<{
  id: PaymentMethod;
  label: string;
  subtitle: string;
}> = [
  { id: 'Tarjeta', label: 'Tarjeta', subtitle: 'Visa · MC · Amex' },
  { id: 'Yape', label: 'Yape', subtitle: 'Celular + código' },
  { id: 'Plin', label: 'Plin', subtitle: 'Pago al instante' },
  { id: 'PagoEfectivo', label: 'PagoEfectivo', subtitle: 'Banca / Agentes' },
];

export function DonationModal({
  report,
  profile,
  onClose,
  onSuccessToast,
}: DonationModalProps) {
  const [method, setMethod] = useState<PaymentMethod>('Tarjeta');
  const [amount, setAmount] = useState(20);
  const [customAmount, setCustomAmount] = useState('');

  // Tarjeta
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  // Yape / Plin / PagoEfectivo
  const [phoneNumber, setPhoneNumber] = useState('');
  const [yapeApprovalCode, setYapeApprovalCode] = useState('');
  const [payerEmail, setPayerEmail] = useState(profile.email || '');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState<{
    appliedAmount: number;
    reference: string;
    method: PaymentMethod;
    maskedAccount: string;
    dateLabel: string;
  } | null>(null);

  useEffect(() => {
    if (report) {
      setMethod('Tarjeta');
      setAmount(20);
      setCustomAmount('');
      setCardNumber('');
      setCardName(profile.name || '');
      setCardExp('');
      setCardCvv('');
      setPhoneNumber('');
      setYapeApprovalCode('');
      setPayerEmail(profile.email || '');
      setErrorMsg('');
      setReceipt(null);
    }
  }, [report?.id, profile.name, profile.email]);

  if (!report) return null;

  const cardDigits = cardNumber.replace(/\D/g, '').slice(0, 16);
  const formattedCard = cardDigits.replace(/(.{4})/g, '$1 ').trim();
  const phoneDigits = phoneNumber.replace(/\D/g, '').slice(0, 9);

  const brand =
    cardDigits[0] === '4'
      ? 'VISA'
      : cardDigits[0] === '5'
        ? 'MASTERCARD'
        : cardDigits[0] === '3'
          ? 'AMEX'
          : 'VISA / MC';

  const handleExpInput = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 4);
    setCardExp(clean.length > 2 ? `${clean.slice(0, 2)}/${clean.slice(2)}` : clean);
  };

  const fillTestCredentials = () => {
    setErrorMsg('');
    if (method === 'Tarjeta') {
      setCardNumber('1111111111111111');
      if (!cardName.trim()) setCardName(profile.name.toUpperCase());
      if (!cardExp.trim()) setCardExp('08/29');
      if (!cardCvv.trim()) setCardCvv('456');
    } else {
      setPhoneNumber('111111111');
      if (method === 'Yape' && !yapeApprovalCode.trim()) setYapeApprovalCode('482910');
    }
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setErrorMsg('');

    if (!(amount >= 1)) {
      setErrorMsg('Selecciona o ingresa un monto válido desde S/ 1.');
      return;
    }

    let accountLast4 = '1111';
    let maskedAccount = 'Tarjeta •••• 1111';

    if (method === 'Tarjeta') {
      const cvvClean = cardCvv.replace(/\D/g, '');
      const expMatch = /^(\d{2})\/(\d{2})$/.exec(cardExp.trim());
      if (cardDigits.length !== 16) {
        setErrorMsg('Ingresa los 16 dígitos de tu tarjeta.');
        return;
      }
      if (cardName.trim().length < 3) {
        setErrorMsg('Ingresa el nombre del titular tal como figura en la tarjeta.');
        return;
      }
      if (!expMatch || Number(expMatch[1]) < 1 || Number(expMatch[1]) > 12) {
        setErrorMsg('Ingresa una fecha de vencimiento válida (MM/AA).');
        return;
      }
      if (cvvClean.length < 3 || cvvClean.length > 4) {
        setErrorMsg('Ingresa un código de seguridad (CVV) válido de 3 o 4 dígitos.');
        return;
      }
      if (!/^1{16}$/.test(cardDigits)) {
        setErrorMsg(
          'Operación declinada sin cobro: en modo seguro solo se autoriza el número de tarjeta compuesto por unos (1111 1111 1111 1111).'
        );
        return;
      }
      accountLast4 = cardDigits.slice(-4);
      maskedAccount = `${brand} •••• ${accountLast4}`;
    } else {
      if (phoneDigits.length !== 9) {
        setErrorMsg('Ingresa un número de celular de 9 dígitos.');
        return;
      }
      if (method === 'Yape' && yapeApprovalCode.replace(/\D/g, '').length !== 6) {
        setErrorMsg('Ingresa el código de aprobación de Yape (6 dígitos).');
        return;
      }
      if (method === 'PagoEfectivo' && !payerEmail.includes('@')) {
        setErrorMsg('Ingresa un correo válido para emitir tu constancia CIP.');
        return;
      }
      if (!/^1{9}$/.test(phoneDigits)) {
        setErrorMsg(
          `Operación declinada sin cobro: en modo seguro ${method} solo autoriza el número de celular compuesto por unos (111 111 111).`
        );
        return;
      }
      accountLast4 = phoneDigits.slice(-4);
      maskedAccount = `${method} ••• ••• ${phoneDigits.slice(-3)}`;
    }

    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 850));
      const result = await submitReportDonation({
        profile,
        reportId: report.id,
        amount,
        cardLast4: accountLast4,
        paymentMethod: method,
      });

      setReceipt({
        appliedAmount: result.appliedAmount,
        reference: result.reference,
        method,
        maskedAccount,
        dateLabel: new Date().toLocaleString('es-PE', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      });
      onSuccessToast(
        `Aporte confirmado por ${method}: ${formatMoney(result.appliedAmount)} para ${report.id}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo procesar el aporte.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111722]/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl relative">
        {/* Top Checkout Header */}
        <div className="bg-[#111722] text-white px-6 py-4 flex items-center justify-between gap-3 sticky top-0 z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#FFCC05] text-[#111722] font-extrabold flex items-center justify-center shrink-0 text-xs">
              B
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#FFCC05] flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Checkout Ciudadano BACHE
              </div>
              <div className="text-xs font-semibold text-slate-200 truncate">
                {report.street}, {report.district} · {DAMAGE_META[report.type].short}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar pasarela de pago"
            className="text-slate-400 hover:text-white p-1.5 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {receipt ? (
            <div className="text-center py-2">
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-extrabold text-[#111722]">¡Pago confirmado!</h2>
              <p className="text-xs text-slate-500 mt-1">
                Tu aporte ya se sumó en vivo al presupuesto de reparación (sin débito real).
              </p>

              <div className="mt-5 border border-slate-200 rounded-xl divide-y divide-slate-100 text-left text-xs">
                <div className="flex justify-between px-4 py-2.5">
                  <span className="text-slate-500">Monto acreditado</span>
                  <strong className="font-mono tabular-nums text-sm text-emerald-700">
                    {formatMoney(receipt.appliedAmount)}
                  </strong>
                </div>
                <div className="flex justify-between px-4 py-2.5 gap-4">
                  <span className="text-slate-500">Obra apoyada</span>
                  <strong className="text-right text-[#111722]">
                    {report.street}, {report.district}
                  </strong>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <span className="text-slate-500">Medio de pago</span>
                  <strong className="font-mono text-[#111722]">{receipt.maskedAccount}</strong>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <span className="text-slate-500">Fecha y hora</span>
                  <strong>{receipt.dateLabel}</strong>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <span className="text-slate-500">N.° de operación</span>
                  <strong className="font-mono">{receipt.reference}</strong>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="mt-5 w-full rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] text-[#111722] font-bold py-3 text-sm transition-colors cursor-pointer"
              >
                Volver a Donaciones
              </button>
            </div>
          ) : (
            <form onSubmit={(ev) => void handleSubmit(ev)} className="space-y-4" noValidate>
              {/* Order Summary Strip */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="text-slate-500 block">Aporte para {report.id}</span>
                  <strong className="text-[#111722]">
                    Faltan {formatMoney(Math.max(0, report.goal - report.raised))} para completar
                  </strong>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 block">
                    Total a aportar
                  </span>
                  <strong className="text-xl font-extrabold font-mono tabular-nums text-[#111722]">
                    {formatMoney(amount)}
                  </strong>
                </div>
              </div>

              {/* Amount Selection */}
              <div>
                <div className="text-xs font-bold text-slate-800 mb-1.5">1. Elige el monto</div>
                <div className="grid grid-cols-5 gap-2">
                  {PRESET_AMOUNTS.map((val) => {
                    const active = !customAmount && amount === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setCustomAmount('');
                          setAmount(val);
                        }}
                        className={`py-2 rounded-xl text-xs font-bold font-mono tabular-nums border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FFCC05] border-[#D97706] text-[#111722]'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        S/{val}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={customAmount}
                  onChange={(ev) => {
                    const v = ev.target.value;
                    setCustomAmount(v);
                    const parsed = Math.floor(Number(v));
                    if (parsed >= 1) setAmount(parsed);
                  }}
                  placeholder="O escribe otro monto en S/ (ej.: 35)"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
                />
              </div>

              {/* Payment Methods Tabs */}
              <div>
                <div className="text-xs font-bold text-slate-800 mb-1.5">
                  2. Selecciona tu método de pago
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAYMENT_TABS.map((tab) => {
                    const active = method === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setMethod(tab.id);
                          setErrorMsg('');
                        }}
                        className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#111722] bg-[#111722] text-white shadow-xs'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{tab.label}</div>
                        <div
                          className={`text-[10px] mt-0.5 ${
                            active ? 'text-[#FFCC05]' : 'text-slate-400'
                          }`}
                        >
                          {tab.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Helper banner explaining safe test credentials */}
              <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-[11px] text-amber-950">
                <span className="flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  {method === 'Tarjeta'
                    ? 'Sin cobro real: usa tarjeta 1111 1111 1111 1111 y cualquier MM/AA o CVV.'
                    : `Sin cobro real: usa celular 111 111 111 para confirmar por ${method}.`}
                </span>
                <button
                  type="button"
                  onClick={fillTestCredentials}
                  className="inline-flex items-center gap-1 font-bold text-amber-950 underline hover:text-amber-700 shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  Rellenar unos
                </button>
              </div>

              {/* Dynamic Realistic Payment Form */}
              {method === 'Tarjeta' && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-gradient-to-br from-[#1B2432] to-[#0F1620] text-white p-4">
                    <div className="flex items-center justify-between text-[10px] tracking-widest text-slate-300">
                      <span>PASARELA SEGURA · PEN</span>
                      <span className="text-[#FFCC05] font-bold">{brand}</span>
                    </div>
                    <div className="font-mono text-base tracking-widest my-3 tabular-nums">
                      {(cardDigits + '••••••••••••••••').slice(0, 16).replace(/(.{4})/g, '$1 ').trim()}
                    </div>
                    <div className="flex items-center justify-between text-[11px] uppercase text-slate-300">
                      <span className="truncate max-w-[200px]">{cardName || 'TITULAR'}</span>
                      <span className="font-mono tabular-nums">{cardExp || 'MM/AA'}</span>
                    </div>
                  </div>

                  <label className="block text-xs font-semibold text-slate-700">
                    Número de tarjeta
                    <input
                      value={formattedCard}
                      onChange={(ev) => setCardNumber(ev.target.value)}
                      inputMode="numeric"
                      maxLength={19}
                      placeholder="1111 1111 1111 1111"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-slate-700">
                    Nombre del titular
                    <input
                      value={cardName}
                      onChange={(ev) => setCardName(ev.target.value)}
                      placeholder="Como figura en la tarjeta"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Vencimiento (cualquier MM/AA)
                      <input
                        value={cardExp}
                        onChange={(ev) => handleExpInput(ev.target.value)}
                        inputMode="numeric"
                        maxLength={5}
                        placeholder="08/29"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700">
                      CVV (cualquier 3-4 dígitos)
                      <input
                        type="password"
                        value={cardCvv}
                        onChange={(ev) => setCardCvv(ev.target.value)}
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="456"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              )}

              {method === 'Yape' && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-gradient-to-br from-[#6D1B7B] to-[#4A1259] text-white p-4 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl bg-white text-[#4A1259] flex items-center justify-center shrink-0">
                      <QrCode className="w-11 h-11" />
                    </div>
                    <div className="text-xs">
                      <div className="font-extrabold text-sm text-[#00D4B4]">Paga con Yape</div>
                      <p className="text-purple-100 mt-0.5 leading-snug">
                        Ingresa tu número de celular (111111111) y cualquier código de aprobación de
                        6 dígitos generado en tu app.
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Número de celular Yape
                      <div className="relative mt-1">
                        <Smartphone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          value={phoneDigits}
                          onChange={(ev) => setPhoneNumber(ev.target.value)}
                          inputMode="numeric"
                          maxLength={9}
                          placeholder="111111111"
                          className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-2 text-sm font-mono focus:border-[#6D1B7B] focus:outline-none"
                        />
                      </div>
                    </label>

                    <label className="block text-xs font-semibold text-slate-700">
                      Código de aprobación (6 dígitos)
                      <input
                        value={yapeApprovalCode}
                        onChange={(ev) =>
                          setYapeApprovalCode(ev.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Ej.: 482910"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono tracking-widest focus:border-[#6D1B7B] focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              )}

              {method === 'Plin' && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0F4C81] text-white p-4 flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl bg-white text-[#0F4C81] flex items-center justify-center shrink-0">
                      <QrCode className="w-11 h-11" />
                    </div>
                    <div className="text-xs">
                      <div className="font-extrabold text-sm text-[#7DD3FC]">
                        Transferencia inmediata Plin
                      </div>
                      <p className="text-sky-100 mt-0.5 leading-snug">
                        Compatible con BBVA, Interbank, Scotiabank y BanBif. Ingresa el celular
                        111111111 para validar el aporte sin cobro.
                      </p>
                    </div>
                  </div>

                  <label className="block text-xs font-semibold text-slate-700">
                    Número de celular afiliado a Plin
                    <div className="relative mt-1">
                      <Smartphone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        value={phoneDigits}
                        onChange={(ev) => setPhoneNumber(ev.target.value)}
                        inputMode="numeric"
                        maxLength={9}
                        placeholder="111111111"
                        className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-2 text-sm font-mono focus:border-[#0284C7] focus:outline-none"
                      />
                    </div>
                  </label>
                </div>
              )}

              {method === 'PagoEfectivo' && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-slate-900 text-white p-4 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-[#FFCC05] text-[#111722] flex items-center justify-center shrink-0">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div className="text-xs">
                      <div className="font-extrabold text-sm text-[#FFCC05]">
                        PagoEfectivo · Código CIP
                      </div>
                      <p className="text-slate-300 mt-0.5 leading-snug">
                        Banca por internet y agentes BCP, BBVA, Interbank o Scotiabank. Ingresa el
                        celular 111111111 y tu correo.
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Celular de contacto
                      <input
                        value={phoneDigits}
                        onChange={(ev) => setPhoneNumber(ev.target.value)}
                        inputMode="numeric"
                        maxLength={9}
                        placeholder="111111111"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#FFCC05] focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700">
                      Correo para recibo CIP
                      <input
                        type="email"
                        value={payerEmail}
                        onChange={(ev) => setPayerEmail(ev.target.value)}
                        placeholder="tu.correo@gmail.com"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#FFCC05] focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              )}

              {errorMsg && (
                <p
                  className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl p-3"
                  role="alert"
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#FFCC05] hover:bg-[#F2BE00] disabled:opacity-60 text-[#111722] font-extrabold py-3.5 text-sm transition-colors cursor-pointer shadow-xs"
              >
                {submitting
                  ? `Confirmando pago con ${method}...`
                  : `Pagar ${formatMoney(amount)} con ${method}`}
              </button>

              <p className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1.5 pt-1">
                <Lock className="w-3 h-3" />
                Pasarela de demostración · No realiza débitos ni cargos reales
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

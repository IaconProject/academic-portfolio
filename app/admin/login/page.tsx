'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/browser';
import { isSupabaseAuthConfigured } from '@/lib/supabase/config';
import {
  removeSessionItem,
  writeSessionItem,
} from '@/lib/admin-session-storage';
import {
  coverFrame,
  EYE_ANCHOR,
  gazeFrame,
  gazeTowards,
  JUMP_FRAMES,
  type CoverClip,
  type Gaze,
} from '@/lib/login-character';

type LoginStep =
  | 'credentials'
  | 'challenge'
  | 'enrollment'
  | 'reset-request'
  | 'reset-verify'
  | 'complete';

type CharacterMode = 'pointer' | 'typing' | 'privacy';

function friendlyAuthError(message?: string) {
  const value = (message || '').toLowerCase();
  if (value.includes('invalid login credentials')) {
    return 'E-posta adresi veya parola hatalı.';
  }
  if (value.includes('email not confirmed')) {
    return 'Supabase hesabının e-posta doğrulaması tamamlanmamış.';
  }
  if (value.includes('mfa') || value.includes('challenge')) {
    return 'Doğrulama kodu kabul edilmedi. Yeni kodla tekrar deneyin.';
  }
  return 'Giriş tamamlanamadı. Bilgileri kontrol edip tekrar deneyin.';
}

export default function AdminLoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => createBrowserSupabaseClient(), []);
  const [step, setStep] = useState<LoginStep>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [factorId, setFactorId] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [activeField, setActiveField] = useState<'email' | 'password' | null>(
    null
  );

  const completeLogin = useCallback(async () => {
    setIsBusy(true);
    setError('');
    try {
      const response = await fetch('/api/blog/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success !== true) {
        throw new Error(
          payload?.error?.message || 'Blog yönetici yetkisi doğrulanamadı.'
        );
      }

      // Only a non-sensitive UI marker is persisted. The compatibility token
      // remains in an HttpOnly cookie and cannot be read by JavaScript.
      writeSessionItem('academic_admin_auth', 'true');
      removeSessionItem('admin_token');
      setStep('complete');
      router.replace('/admin?tab=visitors');
      router.refresh();
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'Yönetici oturumu açılamadı.'
      );
    } finally {
      setIsBusy(false);
    }
  }, [router]);

  const prepareSecondFactor = useCallback(async () => {
    if (!supabase) return;
    setIsBusy(true);
    setError('');
    try {
      const assurance =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assurance.error) throw assurance.error;

      if (assurance.data.currentLevel === 'aal2') {
        await completeLogin();
        return;
      }

      const factors = await supabase.auth.mfa.listFactors();
      if (factors.error) throw factors.error;
      const verifiedFactor = factors.data.totp.find(
        (factor) => factor.status === 'verified'
      );

      if (verifiedFactor) {
        setFactorId(verifiedFactor.id);
        setCode('');
        setStep('challenge');
        return;
      }

      // Remove abandoned enrollment attempts before starting a fresh setup.
      for (const pendingFactor of factors.data.totp.filter(
        (factor) => factor.status !== 'verified'
      )) {
        await supabase.auth.mfa.unenroll({ factorId: pendingFactor.id });
      }

      const enrollment = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Muhammed Akan Blog CMS',
      });
      if (enrollment.error) throw enrollment.error;

      setFactorId(enrollment.data.id);
      setQrCode(enrollment.data.totp.qr_code);
      setSecret(enrollment.data.totp.secret);
      setCode('');
      setStep('enrollment');
    } catch (mfaError) {
      setError(
        friendlyAuthError(
          mfaError instanceof Error ? mfaError.message : undefined
        )
      );
    } finally {
      setIsBusy(false);
    }
  }, [completeLogin, supabase]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    void supabase.auth.mfa
      .getAuthenticatorAssuranceLevel()
      .then(({ data }) => {
        if (!active) return;
        if (data?.currentLevel === 'aal2') void completeLogin();
        else if (data?.currentLevel === 'aal1') void prepareSecondFactor();
      });

    return () => {
      active = false;
    };
  }, [completeLogin, prepareSecondFactor, supabase]);

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setError('');
    setNotice('');
    try {
      let supabaseError: Error | null = null;
      if (supabase) {
        const result = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (!result.error) {
          await prepareSecondFactor();
          return;
        }
        supabaseError = result.error;
      }

      // Geçiş döneminde mevcut portfolyo yöneticisi hesabını korur. Bu yol
      // yalnızca server-side ALLOW_LEGACY_ADMIN_LOGIN=true iken açıktır.
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success !== true) {
        if (response.status === 410 && supabaseError) throw supabaseError;
        throw new Error(
          typeof payload?.error === 'string'
            ? payload.error
            : friendlyAuthError(supabaseError?.message)
        );
      }

      // Legacy token yalnız HttpOnly cookie'de kalır; tarayıcı depolamasına
      // taşınmaz. Marker yalnız eski panelin görsel oturum durumudur.
      writeSessionItem('academic_admin_auth', 'true');
      removeSessionItem('admin_token');
      setStep('complete');
      router.replace('/admin?tab=visitors');
      router.refresh();
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : 'Giriş tamamlanamadı. Bilgileri kontrol edip tekrar deneyin.'
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_otp',
          email: resetEmail.trim(),
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success !== true) {
        throw new Error(payload?.error || 'Doğrulama kodu gönderilemedi.');
      }
      setNotice(payload.message || 'Doğrulama kodu e-posta adresinize gönderildi.');
      setResetCode('');
      setStep('reset-verify');
    } catch (resetError) {
      setError(
        resetError instanceof Error
          ? resetError.message
          : 'Doğrulama kodu gönderilemedi.'
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function completePasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 8) {
      setError('Yeni parola en az 8 karakter olmalıdır.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Yeni parolalar birbiriyle eşleşmiyor.');
      return;
    }
    if (!/^\d{6}$/.test(resetCode)) {
      setError('E-postadaki 6 haneli doğrulama kodunu girin.');
      return;
    }

    setIsBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_and_reset',
          email: resetEmail.trim(),
          otpCode: resetCode,
          newPassword,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success !== true) {
        throw new Error(payload?.error || 'Parola güncellenemedi.');
      }
      setEmail(resetEmail.trim());
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setConfirmPassword('');
      setStep('credentials');
      setNotice(
        payload.message || 'Parolanız güncellendi. Yeni parolanızla giriş yapabilirsiniz.'
      );
    } catch (resetError) {
      setError(
        resetError instanceof Error
          ? resetError.message
          : 'Parola güncellenemedi.'
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function verifySecondFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !factorId || !/^\d{6}$/.test(code)) {
      setError('Authenticator uygulamasındaki 6 haneli kodu girin.');
      return;
    }

    setIsBusy(true);
    setError('');
    try {
      const result = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code,
      });
      if (result.error) throw result.error;
      await completeLogin();
    } catch (verifyError) {
      setCode('');
      setError(
        friendlyAuthError(
          verifyError instanceof Error ? verifyError.message : undefined
        )
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function startOver() {
    if (supabase) await supabase.auth.signOut({ scope: 'local' });
    setStep('credentials');
    setActiveField(null);
    setPassword('');
    setCode('');
    setFactorId('');
    setQrCode('');
    setSecret('');
    setError('');
    setNotice('');
    setResetCode('');
    setNewPassword('');
    setConfirmPassword('');
  }

  async function copySecret() {
    if (!secret || !navigator.clipboard) return;
    await navigator.clipboard.writeText(secret);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  const characterMode: CharacterMode =
    step !== 'credentials'
      ? 'pointer'
      : activeField === 'password'
        ? 'privacy'
        : activeField === 'email'
          ? 'typing'
          : 'pointer';

  const heading =
    step === 'credentials'
      ? 'Hoş geldin'
      : step === 'challenge'
        ? 'Kodu doğrula'
        : step === 'enrollment'
          ? 'Authenticator kurulumu'
          : step === 'reset-request'
            ? 'Parolanı yenile'
            : step === 'reset-verify'
              ? 'Yeni parolanı belirle'
              : 'Giriş tamamlandı';

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#fff7df] p-4 text-[#27333b] sm:p-6 lg:p-10">
      <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-[#ffdd71]/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-[#b9ead5]/45 blur-3xl" />
      <Link
        href="/"
        className="absolute left-5 top-5 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-2 text-xs font-bold text-[#73550e] shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:bg-white sm:left-8 sm:top-8"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Siteye dön
      </Link>
      <div className="relative flex w-full max-w-md flex-col items-center">
        <section className="relative z-10 -mb-4 flex items-end justify-center overflow-hidden" aria-hidden="true">
          <CharacterFrames mode={characterMode} emailLength={email.length} />
        </section>

        <section className="relative z-20 w-full overflow-hidden rounded-[2.25rem] border border-[#ead9ad] bg-white p-6 shadow-[0_30px_90px_rgba(72,53,20,0.18)] sm:p-10">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-6 text-center">
              <h1 className="text-2xl font-black tracking-[-0.045em] text-[#27333b] sm:text-[1.75rem]">
                {heading}
              </h1>
              {step === 'credentials' ? (
                <p className="mt-1.5 text-sm leading-6 text-[#66737b]">
                  Devam etmek için giriş yap.
                </p>
              ) : null}
            </div>

            {!isSupabaseAuthConfigured ? (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                Supabase Auth henüz yapılandırılmamış. Ortam değişkenlerine
                proje URL&apos;sini ve publishable key&apos;i ekleyin.
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
              >
                {error}
              </div>
            ) : null}

            {notice ? (
              <div
                role="status"
                className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                {notice}
              </div>
            ) : null}

            {step === 'credentials' ? (
              <form onSubmit={submitCredentials} className="space-y-5">
                <label className="block space-y-2">
                  <span className="text-sm font-bold">E-posta adresi</span>
                  <span className="relative block">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
                    <input
                      type="email"
                      autoComplete="username"
                      required
                      value={email}
                      onFocus={() => setActiveField('email')}
                      onBlur={() => setActiveField(null)}
                      onChange={(event) => setEmail(event.target.value)}
                      className="h-14 w-full rounded-[1.1rem] border border-[#e7ddc7] bg-[#fffdf7] px-12 py-3.5 text-[#27333b] outline-none transition placeholder:text-[#a9a196] focus:border-[#edb52c] focus:ring-4 focus:ring-[#f7d66c]/35"
                      placeholder="bilgi@muhammedakan.com"
                    />
                  </span>
                </label>

                <label className="block space-y-2">
                  <span className="flex items-center justify-between gap-3 text-sm font-bold">
                    <span>Parola</span>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        setResetEmail(email.trim());
                        setError('');
                        setNotice('');
                        setStep('reset-request');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 transition hover:text-amber-900 hover:underline dark:text-amber-400 dark:hover:text-amber-300"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Şifremi unuttum
                    </button>
                  </span>
                  <span className="relative block">
                    <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onFocus={() => setActiveField('password')}
                      onBlur={() => setActiveField(null)}
                      onChange={(event) => setPassword(event.target.value)}
                      className="h-14 w-full rounded-[1.1rem] border border-[#e7ddc7] bg-[#fffdf7] px-12 py-3.5 pr-14 text-[#27333b] outline-none transition placeholder:text-[#a9a196] focus:border-[#edb52c] focus:ring-4 focus:ring-[#f7d66c]/35"
                      placeholder="••••••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-800 dark:hover:bg-stone-800 dark:hover:text-white"
                      aria-label={showPassword ? 'Parolayı gizle' : 'Parolayı göster'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-[1.1rem] bg-[#27333b] px-5 text-sm font-extrabold text-white shadow-[0_12px_24px_rgba(39,51,59,0.18)] transition hover:-translate-y-0.5 hover:bg-[#3a4b55] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <ArrowRight className="h-5 w-5" />
                  )}
                  Güvenli giriş yap
                </button>
              </form>
            ) : null}

            {step === 'reset-request' ? (
              <form onSubmit={requestPasswordReset} className="space-y-5">
                <p className="text-sm leading-6 text-stone-600 dark:text-stone-300">
                  Kayıtlı yönetici e-posta adresinize 10 dakika geçerli,
                  6 haneli bir doğrulama kodu göndereceğiz.
                </p>
                <label className="block space-y-2">
                  <span className="text-sm font-bold">Yönetici e-postası</span>
                  <span className="relative block">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      className="w-full rounded-2xl border border-stone-300 bg-white px-12 py-3.5 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 dark:border-stone-700 dark:bg-stone-900"
                      placeholder="bilgi@muhammedakan.com"
                    />
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-950 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                >
                  {isBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Mail className="h-5 w-5" />
                  )}
                  Doğrulama kodu gönder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setStep('credentials');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-300 px-4 py-3 text-sm font-bold text-stone-600 transition hover:bg-stone-100 hover:text-stone-950 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-900 dark:hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Giriş ekranına dön
                </button>
              </form>
            ) : null}

            {step === 'reset-verify' ? (
              <form onSubmit={completePasswordReset} className="space-y-4">
                <p className="text-sm leading-6 text-stone-600 dark:text-stone-300">
                  <strong>{resetEmail}</strong> adresine gönderilen kodu ve yeni
                  parolanızı girin.
                </p>
                <label className="block space-y-2">
                  <span className="text-sm font-bold">6 haneli kod</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={resetCode}
                    onChange={(event) =>
                      setResetCode(
                        event.target.value.replace(/\D/g, '').slice(0, 6)
                      )
                    }
                    className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3.5 text-center font-mono text-2xl font-black tracking-[0.3em] outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 dark:border-stone-700 dark:bg-stone-900"
                    aria-label="E-posta doğrulama kodu"
                    placeholder="000000"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-sm font-bold">Yeni parola</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3.5 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 dark:border-stone-700 dark:bg-stone-900"
                    placeholder="En az 8 karakter"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-sm font-bold">Yeni parola tekrar</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3.5 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 dark:border-stone-700 dark:bg-stone-900"
                    placeholder="Yeni parolayı tekrar girin"
                  />
                </label>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-950 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
                >
                  {isBusy ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-5 w-5" />
                  )}
                  Parolayı güvenle güncelle
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setStep('reset-request');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-300 px-4 py-3 text-sm font-bold text-stone-600 transition hover:bg-stone-100 hover:text-stone-950 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-900 dark:hover:text-white"
                >
                  <RefreshCw className="h-4 w-4" />
                  Yeni kod iste
                </button>
              </form>
            ) : null}

            {step === 'enrollment' ? (
              <div className="space-y-5">
                <p className="text-sm leading-6 text-stone-600 dark:text-stone-300">
                  Authenticator uygulamanızla QR kodu tarayın. Ardından oluşan
                  6 haneli kodu aşağıya girerek MFA&apos;yı etkinleştirin.
                </p>
                {qrCode ? (
                  <div className="mx-auto w-fit rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
                    <Image
                      src={qrCode}
                      alt="TOTP authenticator kurulum QR kodu"
                      width={220}
                      height={220}
                      unoptimized
                      className="h-[220px] w-[220px]"
                    />
                  </div>
                ) : null}
                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 dark:border-stone-800 dark:bg-stone-900">
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Elle kurulum anahtarı
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="min-w-0 flex-1 break-all text-xs font-bold text-stone-800 dark:text-stone-200">
                      {secret}
                    </code>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="rounded-xl border border-stone-200 bg-white p-2 text-stone-500 transition hover:text-stone-950 dark:border-stone-700 dark:bg-stone-800 dark:hover:text-white"
                      aria-label="Kurulum anahtarını kopyala"
                    >
                      {copied ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                <MfaCodeForm
                  code={code}
                  setCode={setCode}
                  isBusy={isBusy}
                  onSubmit={verifySecondFactor}
                  buttonLabel="MFA'yı etkinleştir"
                />
              </div>
            ) : null}

            {step === 'challenge' ? (
              <div className="space-y-5">
                <p className="text-sm leading-6 text-stone-600 dark:text-stone-300">
                  Authenticator uygulamanızdaki güncel 6 haneli kodu girin.
                  Kodlar yaklaşık 30 saniyede bir yenilenir.
                </p>
                <MfaCodeForm
                  code={code}
                  setCode={setCode}
                  isBusy={isBusy}
                  onSubmit={verifySecondFactor}
                  buttonLabel="Kodu doğrula"
                />
                <button
                  type="button"
                  onClick={startOver}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-300 px-4 py-3 text-sm font-bold text-stone-600 transition hover:bg-stone-100 hover:text-stone-950 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-900 dark:hover:text-white"
                >
                  <RefreshCw className="h-4 w-4" />
                  Farklı hesapla başla
                </button>
              </div>
            ) : null}

            {step === 'complete' ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-6 w-6" />
                  Yönetim paneli açılıyor…
                </div>
              </div>
            ) : null}

          </div>
        </section>
      </div>
    </main>
  );
}

// Sprite sheet sabitleri
const FRAME_W = 270;
const FRAME_H = 480;
const COLS = 6;
const FRAMES_PER_SHEET = 60;
const SHEET_COUNT = 4;

const GAZE_SMOOTHING_MS = 70;
const POSE_FADE_MS = 110;
const COVER_RAISE_MS = 420;
const COVER_LOWER_MS = 300;

function CharacterFrames({
  mode,
  emailLength,
}: {
  mode: CharacterMode;
  emailLength: number;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  // Karakterin baktığı nokta (viewport pikseli); null ise karşıya bakar.
  const focusPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    modeRef.current = mode;
    if (mode !== 'typing') return;

    // E-posta yazılırken imleç hareket edene kadar metnin ucuna bak.
    const field = document.activeElement;
    if (!(field instanceof HTMLInputElement)) return;
    const rect = field.getBoundingClientRect();
    const padding = 48;
    focusPointRef.current = {
      x:
        rect.left +
        padding +
        Math.min(emailLength * 8.5, rect.width - padding * 2),
      y: rect.top + rect.height / 2,
    };
  }, [emailLength, mode]);

  useEffect(() => {
    const followPointer = (event: PointerEvent) => {
      focusPointRef.current = { x: event.clientX, y: event.clientY };
    };
    const lookAhead = () => {
      focusPointRef.current = null;
    };

    const root = document.documentElement;
    window.addEventListener('pointermove', followPointer, { passive: true });
    window.addEventListener('pointerdown', followPointer, { passive: true });
    root.addEventListener('mouseleave', lookAhead);
    return () => {
      window.removeEventListener('pointermove', followPointer);
      window.removeEventListener('pointerdown', followPointer);
      root.removeEventListener('mouseleave', lookAhead);
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const body = bodyRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!stage || !body || !canvas || !ctx) return;

    let disposed = false;
    const sheets: (HTMLImageElement | undefined)[] = [];

    const loadImage = async (src: string) => {
      const image = new window.Image();
      image.src = src;
      await image.decode();
      return image;
    };

    // Sheet'ler inene kadar sahne boş kalmasın.
    void loadImage('/media/character/idle.webp')
      .then((poster) => {
        if (!disposed && shownFrame < 0) ctx.drawImage(poster, 0, 0);
      })
      .catch(() => undefined);
    for (let i = 0; i < SHEET_COUNT; i++) {
      void loadImage(`/media/character/sheet_${i}.webp`)
        .then((sheet) => {
          sheets[i] = sheet;
        })
        .catch(() => undefined);
    }

    // Videoda birbirini izlemeyen iki poz arasında, ekrandaki son görüntüden
    // yeni kareye kısa bir erime yapılır.
    const previousPose = document.createElement('canvas');
    previousPose.width = FRAME_W;
    previousPose.height = FRAME_H;
    const previousCtx = previousPose.getContext('2d');

    let shownFrame = -1;
    let fadeStart = 0;
    let isFading = false;

    const draw = (frame: number, now: number) => {
      const sheet = sheets[Math.floor(frame / FRAMES_PER_SHEET)];
      if (!sheet) return;
      if (frame === shownFrame && !isFading) return;

      if (
        previousCtx &&
        shownFrame >= 0 &&
        Math.abs(frame - shownFrame) > JUMP_FRAMES
      ) {
        previousCtx.clearRect(0, 0, FRAME_W, FRAME_H);
        previousCtx.drawImage(canvas, 0, 0);
        fadeStart = now;
        isFading = true;
      }
      shownFrame = frame;

      const fade = isFading ? Math.min(1, (now - fadeStart) / POSE_FADE_MS) : 1;
      isFading = fade < 1;

      const index = frame % FRAMES_PER_SHEET;
      ctx.clearRect(0, 0, FRAME_W, FRAME_H);
      if (isFading) {
        ctx.globalAlpha = 1 - fade;
        ctx.drawImage(previousPose, 0, 0);
        // Saydam kenarlarda toplam opaklık sabit kalsın.
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade;
      }
      ctx.drawImage(
        sheet,
        (index % COLS) * FRAME_W,
        Math.floor(index / COLS) * FRAME_H,
        FRAME_W,
        FRAME_H,
        0,
        0,
        FRAME_W,
        FRAME_H
      );
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };

    const gaze: Gaze = { x: 0, y: 0 };
    let cover = 0;
    let coverClip: CoverClip = 'raise';
    let lastTick = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - lastTick);
      lastTick = now;

      const isPrivate = modeRef.current === 'privacy';
      const focusPoint = focusPointRef.current;
      let target: Gaze = { x: 0, y: 0 };
      if (!isPrivate && focusPoint) {
        // Kart yüksekliği adımlara göre değiştiği için gözlerin yeri her
        // karede okunur; sahne gövde salınımından etkilenmez.
        const rect = stage.getBoundingClientRect();
        target = gazeTowards(
          focusPoint,
          {
            x: rect.left + rect.width * EYE_ANCHOR.x,
            y: rect.top + rect.height * EYE_ANCHOR.y,
          },
          window.innerWidth
        );
      }

      // Süreye bağlı yumuşatma: 60 Hz ve 120 Hz ekranda aynı hız.
      const ease = 1 - Math.exp(-elapsed / GAZE_SMOOTHING_MS);
      gaze.x += (target.x - gaze.x) * ease;
      gaze.y += (target.y - gaze.y) * ease;

      cover = isPrivate
        ? Math.min(1, cover + elapsed / COVER_RAISE_MS)
        : Math.max(0, cover - elapsed / COVER_LOWER_MS);
      if (cover === 0) coverClip = 'raise';
      else if (cover === 1) coverClip = 'lower';

      draw(
        cover > 0 ? coverFrame(coverClip, cover) : gazeFrame(gaze, shownFrame),
        now
      );
      body.style.transform = `translate3d(${gaze.x * 8}px, ${gaze.y * 4}px, 0) rotate(${gaze.x * 1.2}deg)`;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div ref={stageRef}>
      <div
        ref={bodyRef}
        className="will-change-transform"
        style={{ transformOrigin: '50% 100%' }}
      >
        <canvas
          ref={canvasRef}
          width={FRAME_W}
          height={FRAME_H}
          className="h-[14rem] w-auto max-w-none sm:h-[17rem] lg:h-[20rem]"
        />
      </div>
    </div>
  );
}

function MfaCodeForm({
  code,
  setCode,
  isBusy,
  onSubmit,
  buttonLabel,
}: {
  code: string;
  setCode: (value: string) => void;
  isBusy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  buttonLabel: string;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block space-y-2">
        <span className="text-sm font-bold">Tek kullanımlık kod</span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          value={code}
          onChange={(event) =>
            setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
          }
          className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-4 text-center font-mono text-3xl font-black tracking-[0.34em] outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10 dark:border-stone-700 dark:bg-stone-900"
          aria-label="Altı haneli doğrulama kodu"
          placeholder="000000"
        />
      </label>
      <button
        type="submit"
        disabled={isBusy || code.length !== 6}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-950 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-amber-500 dark:text-stone-950 dark:hover:bg-amber-400"
      >
        {isBusy ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <ShieldCheck className="h-5 w-5" />
        )}
        {buttonLabel}
      </button>
    </form>
  );
}

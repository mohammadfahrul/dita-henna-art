import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Key,
  Shield,
  ArrowLeft,
  AlertCircle,
  Eye,
  EyeOff,
  MessageCircle,
  HelpCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { getImageFrameStyle } from '@/utils/formatters';

export const AdminLoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Forgot password & Supabase email recovery state
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetSentMsg, setResetSentMsg] = useState('');
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [recoveryNewPassword, setRecoveryNewPassword] = useState('');
  const [isSavingRecovery, setIsSavingRecovery] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);

  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { success, error: toastError } = useToast();

  useEffect(() => {
    settingsService.getSettings().then(setSettings).catch(() => {});
  }, []);

  useEffect(() => {
    if (window.location.hash.includes('type=recovery')) {
      setIsRecoveryMode(true);
    }
    if (!isSupabaseConfigured) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      }
    });
    return () => sub?.subscription.unsubscribe();
  }, []);

  const from = (location.state as any)?.from?.pathname || '/admin/dashboard';

  // If already authenticated, redirect
  React.useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const result = await login(email, password);
      if (result.success) {
        success('Selamat datang kembali di Dashboard Dita Henna Art!');
        navigate(from, { replace: true });
      } else {
        setErrorMsg(result.error || 'Email atau kata sandi tidak sesuai.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-taupe-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden selection:bg-gold-400 selection:text-taupe-900">
      {/* Soft Glow Background Ambience */}
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.5, 0.78, 0.5] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gold-500/10 rounded-full blur-3xl pointer-events-none"
      />
      <motion.div
        animate={{ scale: [1, 1.1, 1], opacity: [0.35, 0.6, 0.35] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
        className="absolute bottom-10 right-10 w-80 h-80 bg-blush-500/10 rounded-full blur-2xl pointer-events-none"
      />

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4 relative z-10">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs text-taupe-400 hover:text-gold-300 transition-colors mb-6 group"
        >
          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
          <span>Kembali ke Website Publik</span>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="text-center space-y-2.5"
        >
          {/* Brand Logo Medallion with Rotating Gold Halo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="relative w-20 h-20 flex items-center justify-center mx-auto mb-3"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 rounded-full"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(212,175,55,0.85), rgba(212,175,55,0.08) 45%, rgba(212,175,55,0.85) 100%)',
                padding: '1.5px',
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
              }}
            />
            <div className="w-16 h-16 rounded-full bg-white shadow-gold-glow border border-gold-300/60 overflow-hidden p-1 flex items-center justify-center">
              <img
                src={settings.brand_logo || '/icon-192.png'}
                alt="Logo Dita Henna Art"
                className="w-full h-full object-cover rounded-full"
                style={settings.brand_logo ? getImageFrameStyle(settings.brand_logo_frame) : undefined}
              />
            </div>
          </motion.div>

          <h1 className="font-serif text-3xl font-medium text-ivory-50 tracking-tight">
            Portal Internal Admin
          </h1>
          <p className="text-xs text-taupe-300 tracking-[0.2em] uppercase">
            Dita Henna Art • Manajemen Layanan
          </p>

          {/* Subtle Ornamental Gold Divider */}
          <div className="flex items-center justify-center gap-2 pt-1">
            <span className="w-10 h-[1px] bg-gradient-to-r from-transparent to-gold-400/70" />
            <span className="w-1.5 h-1.5 rotate-45 bg-gold-400/80" />
            <span className="w-10 h-[1px] bg-gradient-to-l from-transparent to-gold-400/70" />
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg px-4 relative z-10"
      >
        <div className="relative bg-taupe-900/90 backdrop-blur-xl py-8 px-6 sm:px-10 rounded-3xl border border-taupe-800 shadow-2xl space-y-6 overflow-hidden">
          <div
            className="absolute top-0 inset-x-0 h-[2px] opacity-70"
            style={{
              background: 'linear-gradient(90deg, transparent, #C5A880, transparent)',
            }}
          />
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/60 flex items-start gap-2.5 text-xs text-rose-200 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs uppercase tracking-wider font-semibold text-ivory-100 block mb-1.5">
                Email Admin
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-taupe-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  placeholder="admin@ditahenna.art"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:ring-2 focus:ring-gold-400/30 focus:outline-none text-sm text-taupe-900 font-medium placeholder-taupe-400 transition-all shadow-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs uppercase tracking-wider font-semibold text-ivory-100">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetSentMsg('');
                    setForgotModalOpen(true);
                  }}
                  className="text-[11px] text-gold-400 hover:text-gold-300 underline font-medium"
                >
                  Lupa Kata Sandi?
                </button>
              </div>
              <div className="relative">
                <Key className="w-4 h-4 text-taupe-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:ring-2 focus:ring-gold-400/30 focus:outline-none text-sm text-taupe-900 font-medium placeholder-taupe-400 transition-all shadow-sm font-mono tracking-wider"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-taupe-500 hover:text-taupe-800 transition-colors p-1"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-gold text-sm py-3.5 flex items-center justify-center gap-2 mt-2 shadow-gold-glow disabled:opacity-50 transition-all font-semibold"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Memverifikasi Akun...</span>
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  <span>Masuk ke Dashboard</span>
                </>
              )}
            </button>
          </form>

          {/* Help & Recovery Trigger */}
          <div className="text-center pt-2">
            <p className="text-[11px] text-taupe-500">
              Lupa sandi atau butuh akses akun baru?{' '}
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setResetSentMsg('');
                  setForgotModalOpen(true);
                }}
                className="text-gold-400 hover:text-gold-300 underline inline-flex items-center gap-1 ml-1"
              >
                <HelpCircle className="w-3 h-3" />
                Panduan Pemulihan Akun
              </button>
            </p>
          </div>
        </div>
      </motion.div>

      {/* Modal Lupa Kata Sandi & Cara Pemulihan */}
      <AnimatePresence>
        {forgotModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setForgotModalOpen(false)}
            className="fixed inset-0 z-50 bg-taupe-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-ivory-50 rounded-3xl max-w-md w-full p-6 space-y-5 border border-champagne-300 shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-champagne-200 pb-3">
                <div>
                  <span className="badge-gold text-[10px]">Pemulihan Akses Admin</span>
                  <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                    Lupa Kata Sandi?
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(false)}
                  className="text-taupe-400 hover:text-taupe-800 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {isSupabaseConfigured ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!resetEmail.trim()) return;
                    setIsSendingReset(true);
                    setResetSentMsg('');
                    try {
                      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
                        redirectTo: `${window.location.origin}/admin/login`,
                      });
                      if (error) {
                        toastError(error.message);
                      } else {
                        setResetSentMsg(
                          `Tautan reset kata sandi telah dikirim ke ${resetEmail.trim()}. Periksa inbox atau folder spam Anda.`
                        );
                      }
                    } finally {
                      setIsSendingReset(false);
                    }
                  }}
                  className="space-y-3 text-xs"
                >
                  <p className="text-taupe-600 leading-relaxed">
                    Masukkan email admin yang terdaftar di Supabase Auth untuk menerima tautan pemulihan kata sandi:
                  </p>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="admin@ditahenna.art"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-taupe-900"
                  />
                  {resetSentMsg && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{resetSentMsg}</span>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isSendingReset}
                    className="w-full btn-gold py-2.5 text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{isSendingReset ? 'Mengirim...' : 'Kirim Tautan Reset ke Email'}</span>
                  </button>
                </form>
              ) : (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  <strong>Mode Lokal Aktif:</strong> Reset via email otomatis hanya aktif setelah website terhubung ke Supabase Auth.
                </div>
              )}

              <div className="p-4 rounded-2xl bg-champagne-100/70 border border-champagne-200 text-xs text-taupe-700 space-y-2">
                <strong className="text-taupe-900 block">Cara Pemulihan Alternatif:</strong>
                <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
                  <li>Jika lupa sandi pada akun staff, hubungi <strong>Super Admin</strong> untuk mengatur ulang akses akun Anda.</li>
                  <li>Jika website sudah terhubung ke <strong>Supabase</strong>, Super Admin juga dapat mengirim ulang reset password langsung dari menu <em>Supabase Dashboard → Authentication → Users</em>.</li>
                </ol>
                <a
                  href="https://wa.me/6285796603940?text=Halo%20Super%20Admin%20Dita,%20saya%20membutuhkan%20bantuan%20pemulihan%20kata%20sandi%20akun%20admin%20Dita%20Henna%20Art."
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-800 font-semibold underline pt-1"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Hubungi Super Admin via WhatsApp</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Buat Sandi Baru (Saat Kembali dari Link Email Supabase) */}
      <AnimatePresence>
        {isRecoveryMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-taupe-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="bg-ivory-50 rounded-3xl max-w-md w-full p-6 space-y-4 border border-champagne-300 shadow-2xl"
            >
              <div>
                <span className="badge-gold text-[10px]">Verifikasi Email Berhasil</span>
                <h3 className="font-serif text-xl font-medium text-taupe-900 mt-1">
                  Buat Kata Sandi Baru
                </h3>
                <p className="text-xs text-taupe-500 mt-1">
                  Masukkan kata sandi baru minimal 6 karakter untuk akun admin Anda.
                </p>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (recoveryNewPassword.length < 6) {
                    toastError('Kata sandi baru minimal 6 karakter.');
                    return;
                  }
                  setIsSavingRecovery(true);
                  try {
                    const { error } = await supabase.auth.updateUser({ password: recoveryNewPassword });
                    if (error) {
                      toastError(error.message);
                    } else {
                      success('Kata sandi baru berhasil disimpan! Silakan masuk.');
                      setIsRecoveryMode(false);
                      setRecoveryNewPassword('');
                    }
                  } finally {
                    setIsSavingRecovery(false);
                  }
                }}
                className="space-y-3"
              >
                <input
                  type="password"
                  required
                  minLength={6}
                  value={recoveryNewPassword}
                  onChange={(e) => setRecoveryNewPassword(e.target.value)}
                  placeholder="Kata sandi baru (min. 6 karakter)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900 font-mono"
                />
                <button
                  type="submit"
                  disabled={isSavingRecovery}
                  className="w-full btn-gold py-2.5 text-xs font-semibold"
                >
                  {isSavingRecovery ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

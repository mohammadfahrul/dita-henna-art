import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Menu, X, Sparkles, Calendar, ShieldCheck, Lock, LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { getImageFrameStyle } from '@/utils/formatters';

export const Navbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await settingsService.getSettings();
        setSettings(data);
      } catch {
        // ignore
      }
    };
    loadSettings();

    window.addEventListener('dita-settings-updated', loadSettings);
    window.addEventListener('storage', loadSettings);
    return () => {
      window.removeEventListener('dita-settings-updated', loadSettings);
      window.removeEventListener('storage', loadSettings);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  const navLinks = [
    { label: 'Home', path: '/' },
    { label: 'About', path: '/about' },
    { label: 'Portfolio', path: '/portfolio' },
    { label: 'Packages', path: '/packages' },
    { label: 'Additional Services', path: '/additional-services' },
    { label: 'Contact', path: '/contact' },
  ];

  const isActive = (path: string) => {
    if (path === '/' && location.pathname !== '/') return false;
    return location.pathname.startsWith(path);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'bg-ivory-50/90 backdrop-blur-md shadow-soft border-b border-champagne-200/70 py-3.5'
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-full border border-gold-400/80 bg-ivory-100 flex items-center justify-center shadow-soft overflow-hidden transition-transform duration-300 group-hover:scale-105">
              {settings.brand_logo ? (
                <img
                  src={settings.brand_logo}
                  alt="Dita Henna Art Logo"
                  className="w-full h-full object-cover"
                  style={getImageFrameStyle(settings.brand_logo_frame)}
                />
              ) : (
                <span className="font-serif font-bold text-lg text-gold-600 tracking-tighter">D</span>
              )}
            </div>
            <div>
              <span className="font-serif text-xl sm:text-2xl font-semibold tracking-wider text-taupe-900 block leading-tight">
                Dita Henna Art
              </span>
              <span className="text-[10px] tracking-[0.25em] text-gold-500 uppercase font-medium block">
                Professional Henna • Est. 2023
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`text-sm tracking-wide transition-colors duration-200 relative py-1 font-medium ${
                  isActive(link.path)
                    ? 'text-gold-600 font-semibold'
                    : 'text-taupe-700 hover:text-gold-600'
                }`}
              >
                {link.label}
                {isActive(link.path) && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-gold-400 to-gold-500 rounded-full"
                  />
                )}
              </Link>
            ))}
          </nav>

          {/* Action Buttons */}
          <div className="hidden lg:flex items-center gap-2.5">
            <Link
              to="/booking/status"
              className="text-xs text-taupe-600 hover:text-gold-600 px-3 py-2 rounded-xl transition-colors flex items-center gap-1.5"
              title="Cek Status Booking"
            >
              <ShieldCheck className="w-4 h-4 text-gold-500" />
              <span>Cek Status</span>
            </Link>

            {/* Modern Admin Portal Button */}
            <Link
              to={isAuthenticated ? "/admin/dashboard" : "/admin/login"}
              className="group relative px-3 py-2 rounded-xl border border-champagne-300/80 bg-white/60 hover:bg-taupe-900 hover:border-taupe-900 text-taupe-700 hover:text-ivory-50 text-xs font-medium tracking-wide transition-all duration-300 shadow-sm hover:shadow-soft-md flex items-center gap-1.5"
              title={isAuthenticated ? "Masuk ke Dashboard Admin" : "Portal Login Admin Dita Henna Art"}
            >
              {isAuthenticated ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <LayoutDashboard className="w-3.5 h-3.5 text-gold-500 group-hover:text-gold-300" />
                  <span>Dashboard</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-gold-600 group-hover:text-gold-300 transition-colors" />
                  <span>Admin</span>
                </>
              )}
            </Link>

            <Link
              to="/booking"
              className="btn-gold text-sm px-5 py-2.5 flex items-center gap-2 group ml-1"
            >
              <Calendar className="w-4 h-4 transition-transform group-hover:scale-110" />
              <span>Book Now</span>
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="lg:hidden p-2 rounded-lg text-taupe-700 hover:text-gold-600 hover:bg-champagne-200/50 transition-colors"
            aria-label="Toggle menu"
          >
            {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden bg-ivory-50/98 backdrop-blur-lg border-b border-champagne-200 px-4 pt-3 pb-6 shadow-soft-lg"
          >
          <nav className="flex flex-col gap-1.5 mb-4">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive(link.path)
                    ? 'bg-champagne-200/80 text-gold-600 font-semibold'
                    : 'text-taupe-800 hover:bg-champagne-100 hover:text-gold-600'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link
              to="/booking/status"
              className="px-3 py-2.5 rounded-lg text-sm font-medium text-taupe-700 hover:bg-champagne-100 flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-gold-500" />
              <span>Cek Status Booking</span>
            </Link>
          </nav>

          <div className="space-y-2">
            <Link
              to="/booking"
              className="w-full btn-gold text-sm py-3 flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Book Your Session Now</span>
            </Link>

            {/* Mobile Modern Admin Button */}
            <Link
              to={isAuthenticated ? "/admin/dashboard" : "/admin/login"}
              className="w-full py-2.5 px-3 rounded-xl bg-taupe-900 hover:bg-taupe-800 text-ivory-50 text-xs font-medium flex items-center justify-between shadow-soft transition-colors"
            >
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-gold-500/20 flex items-center justify-center text-gold-400">
                  {isAuthenticated ? <LayoutDashboard className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                </div>
                <span>{isAuthenticated ? 'Masuk ke Dashboard Admin' : 'Portal Login Internal Admin'}</span>
              </div>
              <span className="text-[10px] uppercase tracking-wider text-gold-400 bg-taupe-800 px-2 py-0.5 rounded-full font-mono">
                {isAuthenticated ? 'Online' : 'Khusus Staff'}
              </span>
            </Link>
          </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

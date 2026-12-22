import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  User,
  Calendar as CalendarIcon,
  Package as PackageIcon,
  Layers,
  Image as ImageIcon,
  FileCheck2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Upload,
  X,
  AlertCircle,
  HelpCircle,
  Clock,
  MapPin,
} from 'lucide-react';
import { packageService } from '@/services/packageService';
import { bookingService } from '@/services/bookingService';
import { settingsService, DEFAULT_SETTINGS, SystemSettings } from '@/services/settingsService';
import { Package, AdditionalService } from '@/types/database.types';
import { INITIAL_PACKAGES, INITIAL_ADDITIONAL_SERVICES, getBookingTerms } from '@/constants/packages';
import { formatRupiah, calculateDeposit, getDaysDifference, formatIndonesianDate } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';
import { idbGet, idbSet } from '@/utils/localMediaStore';
import { processImageFile, isSupportedImageFile } from '@/utils/imageUpload';
import { PublicAvailabilityCalendar } from '@/components/common/PublicAvailabilityCalendar';
import { LocationPickerMap } from '@/components/common/LocationPickerMap';
import { ScrollWordHeading } from '@/components/common/ScrollWordHeading';

const BOOKING_DRAFT_KEY = 'dita_booking_draft';
const BOOKING_DRAFT_IMAGES_KEY = 'booking_draft_images';

interface BookingFormState {
  fullName: string;
  whatsappNumber: string;
  email: string;
  eventType: string;
  eventDate: string;
  eventTime: string;
  eventAddress: string;
  eventCity: string;
  eventLat: number | null;
  eventLng: number | null;
  locationMapUrl: string;
  eventNotes: string;
  packageSlug: string;
  bridesmaidHands: number;
  palmHands: number;
  addonNotes: string;
  designNotes: string;
  termsAgreed: boolean;
}

const DEFAULT_BOOKING_FORM: BookingFormState = {
  fullName: '',
  whatsappNumber: '',
  email: '',
  eventType: 'Pernikahan (Akad & Resepsi)',
  eventDate: '',
  eventTime: '08:00',
  eventAddress: '',
  eventCity: 'Kec. Balaesang',
  eventLat: null,
  eventLng: null,
  locationMapUrl: '',
  eventNotes: '',
  packageSlug: 'luxury',
  bridesmaidHands: 0,
  palmHands: 0,
  addonNotes: '',
  designNotes: '',
  termsAgreed: false,
};

function loadSavedBookingDraft(): { formData: BookingFormState; currentStep: number; hasDraft: boolean } {
  try {
    const raw = localStorage.getItem(BOOKING_DRAFT_KEY);
    if (!raw) return { formData: DEFAULT_BOOKING_FORM, currentStep: 1, hasDraft: false };
    const parsed = JSON.parse(raw);
    if (parsed && parsed.formData) {
      const merged: BookingFormState = { ...DEFAULT_BOOKING_FORM, ...parsed.formData };
      const step = typeof parsed.currentStep === 'number' && parsed.currentStep >= 1
        ? Math.min(Math.max(parsed.currentStep, 1), 4)
        : 1;
      const hasContent = Boolean(
        merged.fullName.trim() ||
        merged.whatsappNumber.trim() ||
        merged.eventDate ||
        merged.eventAddress.trim() ||
        step > 1
      );
      return { formData: merged, currentStep: step, hasDraft: hasContent };
    }
  } catch {
    // ignore malformed draft
  }
  return { formData: DEFAULT_BOOKING_FORM, currentStep: 1, hasDraft: false };
}

export const BookingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { error, info } = useToast();
  const appliedPortfolioRef = useRef(false);
  const appliedAddonRef = useRef(false);

  const initialDraft = React.useMemo(() => loadSavedBookingDraft(), []);

  const [packages, setPackages] = useState<Package[]>(INITIAL_PACKAGES);
  const [additionalServices, setAdditionalServices] = useState<AdditionalService[]>(INITIAL_ADDITIONAL_SERVICES);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [dateConflicts, setDateConflicts] = useState<any[]>([]);
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState<number>(initialDraft.currentStep);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [draftRestored, setDraftRestored] = useState<boolean>(initialDraft.hasDraft);
  const [availabilityModalOpen, setAvailabilityModalOpen] = useState<boolean>(false);

  useEffect(() => {
    const loadBookingInit = async () => {
      try {
        const [pkgList, addonsList, setts, blocked] = await Promise.all([
          packageService.getPackages(),
          packageService.getAdditionalServices(),
          settingsService.getSettings(),
          bookingService.getBlockedDates(),
        ]);
        if (pkgList && pkgList.length > 0) setPackages(pkgList);
        if (addonsList && addonsList.length > 0) setAdditionalServices(addonsList);
        setSettings(setts);
        setBlockedDates(blocked);
      } catch (err) {
        console.warn('Fallback booking data:', err);
      }
    };
    loadBookingInit();
  }, []);

  // Form State (initialized from auto-saved draft if available)
  const [formData, setFormData] = useState<BookingFormState>(() => ({
    ...initialDraft.formData,
    packageSlug: searchParams.get('package') || initialDraft.formData.packageSlug || 'luxury',
  }));

  // Compute minimum booking date dynamically from System Settings
  const minBookingDays = settings.min_booking_days_notice || 7;
  const minDateObj = new Date();
  minDateObj.setDate(minDateObj.getDate() + minBookingDays);
  const minDateStr = `${minDateObj.getFullYear()}-${String(minDateObj.getMonth() + 1).padStart(2, '0')}-${String(minDateObj.getDate()).padStart(2, '0')}`;
  const isSelectedDateBlocked = Boolean(
    formData.eventDate &&
    (blockedDates.includes(formData.eventDate) ||
      dateConflicts.some((c) => c.conflict_type === 'CALENDAR_BLOCK'))
  );
  const dynamicBookingTerms = React.useMemo(() => getBookingTerms(settings), [settings]);

  // Conflict detection hook
  useEffect(() => {
    if (formData.eventDate) {
      bookingService.checkConflicts(formData.eventDate).then(setDateConflicts);
    } else {
      setDateConflicts([]);
    }
  }, [formData.eventDate]);

  // Reference images (base64 or object url)
  const [referenceImages, setReferenceImages] = useState<{ name: string; url: string; size: number }[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Restore reference images from IndexedDB draft on mount & attach portfolio reference if passed
  useEffect(() => {
    const incomingRef = (location.state as any)?.referenceDesign as
      | { title?: string; category?: string; image_url?: string }
      | undefined;

    idbGet<{ name: string; url: string; size: number }[]>(BOOKING_DRAFT_IMAGES_KEY).then((savedImgs) => {
      const baseList = Array.isArray(savedImgs) ? savedImgs : [];
      if (incomingRef?.image_url && !appliedPortfolioRef.current) {
        appliedPortfolioRef.current = true;
        const exists = baseList.some((img) => img.url === incomingRef.image_url);
        const nextList =
          !exists && baseList.length < 5
            ? [
              ...baseList,
              {
                name: `${incomingRef.title || 'Referensi Portofolio'}.jpg`,
                url: incomingRef.image_url,
                size: 0,
              },
            ]
            : baseList;
        setReferenceImages(nextList);

        setFormData((prev) => ({
          ...prev,
          designNotes: prev.designNotes.trim()
            ? prev.designNotes
            : `Referensi dari Portofolio: ${incomingRef.title || 'Pilihan'}${incomingRef.category ? ` (${incomingRef.category})` : ''}`,
        }));

        if (!exists) {
          info(`Referensi desain "${incomingRef.title || 'Portofolio'}" otomatis dilampirkan ke formulir.`);
        }
      } else if (baseList.length > 0) {
        setReferenceImages(baseList);
      }
    });
  }, [location.state, info]);

  // Apply prefilled add-on from AdditionalServicesPage if passed
  useEffect(() => {
    const addonCode = (location.state as any)?.prefillAddon as string | undefined;
    if (!addonCode || appliedAddonRef.current) return;
    appliedAddonRef.current = true;

    if (addonCode === 'BRIDESMAID') {
      setFormData((prev) => ({ ...prev, bridesmaidHands: Math.max(1, prev.bridesmaidHands) }));
      info('Layanan tambahan Henna Bridesmaid ditambahkan ke formulir.');
    } else if (addonCode === 'PALM_HENNA') {
      setFormData((prev) => ({ ...prev, palmHands: Math.max(1, prev.palmHands) }));
      info('Layanan tambahan Henna Telapak Tangan ditambahkan ke formulir.');
    }
  }, [location.state, info]);

  // Auto-save form progress & step to localStorage whenever client edits fields
  useEffect(() => {
    try {
      localStorage.setItem(
        BOOKING_DRAFT_KEY,
        JSON.stringify({
          formData,
          currentStep,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [formData, currentStep]);

  // Auto-save reference images to IndexedDB
  useEffect(() => {
    idbSet(BOOKING_DRAFT_IMAGES_KEY, referenceImages);
  }, [referenceImages]);

  const handleResetDraft = () => {
    localStorage.removeItem(BOOKING_DRAFT_KEY);
    idbSet(BOOKING_DRAFT_IMAGES_KEY, []);
    setFormData({
      ...DEFAULT_BOOKING_FORM,
      packageSlug: searchParams.get('package') || 'luxury',
    });
    setReferenceImages([]);
    setCurrentStep(1);
    setDraftRestored(false);
    info('Formulir pemesanan telah diatur ulang dari awal.');
  };

  // Set package from URL query if provided
  useEffect(() => {
    const pkgFromUrl = searchParams.get('package');
    if (pkgFromUrl && packages.some((p) => p.slug === pkgFromUrl)) {
      setFormData((prev) => ({ ...prev, packageSlug: pkgFromUrl }));
    }
  }, [searchParams, packages]);

  const selectedPackage = packages.find((p) => p.slug === formData.packageSlug) || packages[1] || packages[0];
  const packagePrice = selectedPackage.price;
  const depositAmount = calculateDeposit(packagePrice);

  const bridesmaidService =
    additionalServices.find((s) => s.code === 'BRIDESMAID') || INITIAL_ADDITIONAL_SERVICES[0];
  const palmService =
    additionalServices.find((s) => s.code === 'PALM_HENNA') || INITIAL_ADDITIONAL_SERVICES[1];

  const bridesmaidUnitPrice = bridesmaidService?.price_per_unit ?? 35000;
  const palmUnitPrice = palmService?.price_per_unit ?? 35000;

  const bridesmaidTotal = formData.bridesmaidHands * bridesmaidUnitPrice;
  const palmTotal = formData.palmHands * palmUnitPrice;
  const addonsTotal = bridesmaidTotal + palmTotal;
  const estimatedTotal = packagePrice + addonsTotal;

  // Handle Image Upload (with automatic <= 300 KB optimization)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const maxFiles = 5;

    if (referenceImages.length + files.length > maxFiles) {
      error(`Maksimal ${maxFiles} foto referensi desain.`);
      e.target.value = '';
      return;
    }

    for (const file of Array.from(files)) {
      if (!isSupportedImageFile(file)) {
        error(`Format file ${file.name} tidak didukung. Gunakan JPG, PNG, WEBP, atau HEIC.`);
        continue;
      }

      try {
        const compressedUrl = await processImageFile(file, { maxBytes: 300 * 1024 });
        setReferenceImages((prev) => [
          ...prev,
          {
            name: file.name,
            url: compressedUrl,
            size: file.size,
          },
        ]);
      } catch {
        error(`Gagal memproses file ${file.name}.`);
      }
    }
    e.target.value = '';
  };

  const removeImage = (index: number) => {
    setReferenceImages((prev) => prev.filter((_, i) => i !== index));
  };

  // Step Validation (4 streamlined steps)
  const validateStep = (step: number): boolean => {
    if (step === 1) {
      if (!formData.packageSlug) {
        error('Silakan pilih salah satu paket utama.');
        return false;
      }
      return true;
    }

    if (step === 2) {
      if (!formData.eventDate) {
        error('Silakan pilih tanggal acara.');
        return false;
      }
      if (isSelectedDateBlocked) {
        error('Tanggal yang Anda pilih sedang ditutup dan tidak tersedia. Silakan pilih tanggal lain.');
        return false;
      }
      const daysDiff = getDaysDifference(formData.eventDate);
      if (daysDiff < minBookingDays) {
        error(`Pemesanan wajib diajukan minimal ${minBookingDays} hari sebelum tanggal acara.`);
        return false;
      }
      if (!formData.eventTime) {
        error('Silakan tentukan jam acara.');
        return false;
      }
      if (!formData.eventAddress.trim()) {
        error('Silakan lengkapi alamat lokasi acara.');
        return false;
      }
      return true;
    }

    if (step === 3) {
      if (!formData.fullName.trim()) {
        error('Silakan isi nama lengkap Anda.');
        return false;
      }
      if (!formData.whatsappNumber.trim() || formData.whatsappNumber.length < 9) {
        error('Silakan isi nomor WhatsApp aktif dengan benar.');
        return false;
      }
      return true;
    }

    if (step === 4) {
      if (!formData.termsAgreed) {
        error('Anda wajib menyetujui syarat & ketentuan sebelum mengirimkan permintaan booking.');
        return false;
      }
      return true;
    }

    return true;
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 4));
      window.scrollTo({ top: 120, behavior: 'smooth' });
    }
  };

  const prevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  // Submit Booking
  const handleSubmitBooking = async () => {
    const lastBookingTs = Number(localStorage.getItem('dha_last_booking_ts') || '0');
    if (Date.now() - lastBookingTs < 45000) {
      error('Mohon tunggu beberapa saat sebelum mengajukan pemesanan baru.');
      return;
    }
    if (!validateStep(1) || !validateStep(2) || !validateStep(3) || !validateStep(4)) return;

    setIsSubmitting(true);
    try {
      const latestConflicts = await bookingService.checkConflicts(formData.eventDate);
      const blockedOnSubmit = latestConflicts.some((c) => c.conflict_type === 'CALENDAR_BLOCK');
      if (blockedOnSubmit) {
        setDateConflicts(latestConflicts);
        error('Tanggal yang Anda pilih sedang ditutup dan tidak tersedia. Silakan pilih tanggal lain.');
        setCurrentStep(2);
        return;
      }
      // Generate Unique Booking Code (e.g. DHA-202611-7X9P)
      const now = new Date();
      const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
      const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
      const bookingCode = `DHA-${yearMonth}-${randomSuffix}`;

      const addonsPayload: any[] = [];
      if (formData.bridesmaidHands > 0 && bridesmaidService) {
        addonsPayload.push({
          service_id: bridesmaidService.id,
          service_name: bridesmaidService.name,
          unit_price: bridesmaidUnitPrice,
          quantity: formData.bridesmaidHands,
          total_price: bridesmaidTotal,
          notes: formData.addonNotes || null,
        });
      }
      if (formData.palmHands > 0 && palmService) {
        addonsPayload.push({
          service_id: palmService.id,
          service_name: palmService.name,
          unit_price: palmUnitPrice,
          quantity: formData.palmHands,
          total_price: palmTotal,
          notes: formData.addonNotes || null,
        });
      }

      const bookingRecord = {
        booking_code: bookingCode,
        customer_name: formData.fullName,
        customer_whatsapp: formData.whatsappNumber,
        customer_email: formData.email || null,
        event_type: formData.eventType,
        event_date: formData.eventDate,
        event_time: formData.eventTime,
        event_address: formData.eventAddress,
        event_city: formData.eventCity,
        event_lat: formData.eventLat,
        event_lng: formData.eventLng,
        location_map_url: formData.locationMapUrl?.trim() || null,
        event_notes: formData.eventNotes || null,

        // Snapshot
        package_id: selectedPackage.id,
        package_slug: selectedPackage.slug,
        package_name_snapshot: selectedPackage.name,
        package_price_snapshot: selectedPackage.price,
        package_features_snapshot: selectedPackage.features || [],

        // Financials
        deposit_amount: depositAmount,
        addons_total: addonsTotal,
        transport_cost: 0, // Determined by admin after reviewing address
        total_amount: estimatedTotal,
        remaining_amount: estimatedTotal - depositAmount,

        // Addons
        addons: addonsPayload,
        bridesmaid_hands: formData.bridesmaidHands,
        palm_hands: formData.palmHands,
        addon_notes: formData.addonNotes || null,

        // References
        design_notes: formData.designNotes || null,
        attachments: referenceImages,

        status: 'SUBMITTED',
        created_at: new Date().toISOString(),
      };

      // Submit through bookingService and honor server-generated bookingCode if returned
      const submitResult = await bookingService.submitBooking(bookingRecord);
      const finalBookingCode = submitResult.bookingCode || bookingCode;
      const finalRecord = { ...bookingRecord, booking_code: finalBookingCode };

      // Clear saved draft after successful submission
      localStorage.removeItem(BOOKING_DRAFT_KEY);
      idbSet(BOOKING_DRAFT_IMAGES_KEY, []);

      // Store current booking in session for immediate feedback
      try {
        sessionStorage.setItem('latest_booking', JSON.stringify(finalRecord));
      } catch {
        try {
          sessionStorage.setItem(
            'latest_booking',
            JSON.stringify({ ...finalRecord, attachments: [] })
          );
        } catch {
          // ignore sessionStorage quota errors
        }
      }

      localStorage.setItem('dha_last_booking_ts', String(Date.now()));
      navigate(`/booking/success/${finalBookingCode}`);
    } catch (err: any) {
      error(err.message || 'Gagal mengirim formulir booking. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepsList = [
    { num: 1, label: 'Paket & Layanan', icon: PackageIcon },
    { num: 2, label: 'Jadwal & Lokasi', icon: CalendarIcon },
    { num: 3, label: 'Data & Referensi', icon: User },
    { num: 4, label: 'Ringkasan & Kirim', icon: FileCheck2 },
  ];
  const currentStepInfo = stepsList.find((s) => s.num === currentStep) || stepsList[0];
  const progressPercent = (currentStep / stepsList.length) * 100;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-28">
      {/* Page Header */}
      <div className="text-center space-y-3 mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-champagne-200 text-gold-600 text-xs font-semibold uppercase tracking-widest">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Reservasi Layanan Resmi</span>
        </div>
        <ScrollWordHeading as="h1" start="top 95%" className="font-serif text-3xl sm:text-4xl text-taupe-900 font-normal">
          Formulir Pemesanan Layanan
        </ScrollWordHeading>
        <p className="text-xs sm:text-sm text-taupe-600 font-light max-w-lg mx-auto">
          Lengkapi informasi acara berikut untuk mengajukan jadwal reservasi bersama Dita Henna Art.
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setAvailabilityModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-champagne-300 hover:border-gold-400 text-xs font-medium text-taupe-800 shadow-soft transition-colors"
          >
            <CalendarIcon className="w-3.5 h-3.5 text-gold-600" />
            <span>Cek Kalender Ketersediaan Tanggal</span>
          </button>
        </div>
      </div>

      {/* Auto-saved Draft Banner */}
      {draftRestored && (
        <div className="mb-6 px-4 py-3 rounded-2xl bg-champagne-100/90 border border-gold-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-taupe-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-gold-600 shrink-0" />
            <span>
              Pengisian formulir Anda sebelumnya tersimpan otomatis dan dapat langsung dilanjutkan.
            </span>
          </div>
          <button
            type="button"
            onClick={handleResetDraft}
            className="text-gold-700 hover:text-taupe-900 font-semibold underline self-end sm:self-auto shrink-0"
          >
            Mulai dari Awal
          </button>
        </div>
      )}

      {/* Multi-step Progress Indicator (4 Langkah Ringkas + Mobile-Friendly) */}
      <div className="card-luxury p-4 sm:p-5 rounded-2xl mb-8 border border-champagne-300 space-y-4">
        <div className="flex items-center justify-between text-xs sm:hidden">
          <span className="font-semibold text-taupe-900">
            Tahap {currentStep} dari {stepsList.length}
          </span>
          <span className="badge-gold text-[10px]">{currentStepInfo.label}</span>
        </div>

        <div className="w-full h-1.5 bg-champagne-100 rounded-full overflow-hidden">
          <motion.div
            initial={false}
            animate={{ width: `${progressPercent}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className="h-full bg-gradient-to-r from-gold-400 to-gold-600 rounded-full"
          />
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          {stepsList.map((s) => {
            const Icon = s.icon;
            const isCompleted = currentStep > s.num;
            const isCurrent = currentStep === s.num;

            return (
              <button
                key={s.num}
                type="button"
                disabled={s.num > currentStep}
                className={`flex flex-col items-center gap-1.5 transition-opacity ${s.num <= currentStep ? 'cursor-pointer' : 'cursor-default opacity-60'
                  }`}
                onClick={() => {
                  if (s.num < currentStep) setCurrentStep(s.num);
                }}
              >
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${isCompleted
                    ? 'bg-gold-500 text-white shadow-soft'
                    : isCurrent
                      ? 'bg-taupe-800 text-ivory-50 ring-4 ring-gold-200'
                      : 'bg-champagne-100 text-taupe-400'
                    }`}
                >
                  {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                </div>
                <span
                  className={`text-[10px] sm:text-xs leading-tight ${isCurrent ? 'font-bold text-taupe-900' : 'text-taupe-500'
                    }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP CONTENT CONTAINER */}
      <div className="card-luxury p-6 sm:p-10 rounded-3xl border border-champagne-300 space-y-6">
        <AnimatePresence mode="wait">
          {/* STEP 1: PAKET UTAMA & LAYANAN TAMBAHAN */}
          {currentStep === 1 && (
            <motion.div
              key="booking-step-1"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-8"
            >
              <div className="border-b border-champagne-200 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <span className="section-tag">Tahap 1 dari 4</span>
                  <h2 className="font-serif text-2xl font-medium text-taupe-900">
                    Pilih Paket &amp; Layanan Tambahan
                  </h2>
                  <p className="text-xs text-taupe-500 font-light mt-1">
                    Seluruh paket telah mencakup 1 pasang Press On Nails (dipinjamkan).
                  </p>
                </div>
                {selectedPackage && (
                  <div className="px-3.5 py-2 rounded-xl bg-gold-50 border border-gold-300/80 text-xs">
                    <span className="text-taupe-500 block text-[10px] uppercase tracking-wider">Paket Dipilih:</span>
                    <span className="font-semibold text-taupe-900">{selectedPackage.name}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {packages.map((pkg) => {
                  const isSelected = formData.packageSlug === pkg.slug;
                  const isRoyal = pkg.slug === 'royal-bride';

                  return (
                    <div
                      key={pkg.id}
                      onClick={() => setFormData({ ...formData, packageSlug: pkg.slug })}
                      className={`cursor-pointer rounded-2xl p-5 border-2 transition-all duration-200 flex flex-col justify-between ${isSelected
                        ? 'border-gold-500 bg-gold-50/50 shadow-soft-md ring-2 ring-gold-400/40'
                        : 'border-champagne-200 hover:border-champagne-300 bg-white'
                        }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-serif text-lg font-bold text-taupe-900">
                            {pkg.name}
                          </span>
                          {isRoyal && (
                            <span className="badge-gold text-[10px]">Paling Lengkap</span>
                          )}
                        </div>

                        <div className="flex items-baseline gap-2">
                          <span className="font-serif text-2xl font-bold text-taupe-900">
                            {formatRupiah(pkg.price)}
                          </span>
                          <span className="text-xs text-gold-600 font-medium">
                            (DP sesuai kesepakatan Admin)
                          </span>
                        </div>

                        <p className="text-xs text-taupe-500 line-clamp-2">
                          {pkg.description}
                        </p>

                        <ul className="space-y-1.5 pt-2 border-t border-champagne-200 text-xs text-taupe-600">
                          {pkg.features?.map((f: string, i: number) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-gold-500 shrink-0 mt-0.5" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-4 mt-4 border-t border-champagne-200 flex items-center justify-between">
                        <span className="text-xs font-medium text-gold-600">
                          {isSelected ? '✓ Paket Terpilih' : 'Klik untuk memilih'}
                        </span>
                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center ${isSelected ? 'border-gold-600 bg-gold-600 text-white' : 'border-champagne-300'
                            }`}
                        >
                          {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional Add-ons Section inside Step 1 */}
              <div className="pt-6 border-t border-champagne-200 space-y-4">
                <div>
                  <h3 className="font-serif text-lg font-medium text-taupe-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-gold-600" />
                    <span>Layanan Tambahan (Opsional)</span>
                  </h3>
                  <p className="text-xs text-taupe-500 font-light mt-0.5">
                    Biaya layanan tambahan TIDAK dimasukkan ke dalam DP 50% (hanya dilunasi saat acara).
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Bridesmaid Hands */}
                  <div className="p-4 rounded-2xl bg-white border border-champagne-200 flex items-center justify-between gap-3">
                    <div>
                      <h4 className="font-serif text-sm font-semibold text-taupe-900">
                        {bridesmaidService?.name || 'Henna Bridesmaid'}
                      </h4>
                      <p className="text-[11px] text-taupe-500">
                        {formatRupiah(bridesmaidUnitPrice)} / {bridesmaidService?.unit || 'tangan'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, bridesmaidHands: Math.max(0, prev.bridesmaidHands - 1) }))}
                        className="w-8 h-8 rounded-full bg-champagne-100 text-taupe-700 hover:bg-champagne-200 flex items-center justify-center font-bold"
                      >
                        -
                      </button>
                      <span className="font-serif text-sm font-bold w-8 text-center text-taupe-900">
                        {formData.bridesmaidHands}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, bridesmaidHands: prev.bridesmaidHands + 1 }))}
                        className="w-8 h-8 rounded-full bg-champagne-100 text-taupe-700 hover:bg-champagne-200 flex items-center justify-center font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Palm Henna */}
                  <div className="p-4 rounded-2xl bg-white border border-champagne-200 flex items-center justify-between gap-3">
                    <div>
                      <h4 className="font-serif text-sm font-semibold text-taupe-900">
                        {palmService?.name || 'Henna Telapak Tangan'}
                      </h4>
                      <p className="text-[11px] text-taupe-500">
                        {formatRupiah(palmUnitPrice)} / {palmService?.unit || 'tangan'} (maks 2)
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, palmHands: Math.max(0, prev.palmHands - 1) }))}
                        className="w-8 h-8 rounded-full bg-champagne-100 text-taupe-700 hover:bg-champagne-200 flex items-center justify-center font-bold"
                      >
                        -
                      </button>
                      <span className="font-serif text-sm font-bold w-8 text-center text-taupe-900">
                        {formData.palmHands}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, palmHands: Math.min(2, prev.palmHands + 1) }))}
                        className="w-8 h-8 rounded-full bg-champagne-100 text-taupe-700 hover:bg-champagne-200 flex items-center justify-center font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {(formData.bridesmaidHands > 0 || formData.palmHands > 0) && (
                  <input
                    type="text"
                    placeholder="Catatan layanan tambahan (cth: Bridesmaid 2 orang masing-masing tangan kanan)"
                    value={formData.addonNotes}
                    onChange={(e) => setFormData({ ...formData, addonNotes: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-xs text-taupe-900"
                  />
                )}
              </div>
            </motion.div>
          )}

          {/* STEP 2: JADWAL & LOKASI ACARA */}
          {currentStep === 2 && (
            <motion.div
              key="booking-step-2"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <div className="border-b border-champagne-200 pb-4">
                <span className="section-tag">Tahap 2 dari 4</span>
                <h2 className="font-serif text-2xl font-medium text-taupe-900">
                  Jadwal &amp; Lokasi Acara
                </h2>
                <p className="text-xs text-taupe-500 font-light mt-1">
                  Ketentuan pemesanan: minimal H-{minBookingDays} sebelum hari acara.
                </p>
              </div>

              <div className="space-y-5">
                {/* Sub-card 1: Waktu & Jenis Acara */}
                <div className="p-4 sm:p-5 rounded-2xl bg-ivory-50/70 border border-champagne-200 space-y-4">
                  <div className="flex items-center justify-between border-b border-champagne-200/80 pb-2.5">
                    <span className="text-xs font-serif font-semibold text-taupe-900 flex items-center gap-2">
                      <CalendarIcon className="w-4 h-4 text-gold-600" />
                      <span>1. Waktu &amp; Jenis Acara</span>
                    </span>
                    {formData.eventDate && (
                      <span className="text-[11px] font-medium text-gold-700 bg-gold-50 px-2.5 py-0.5 rounded-full border border-gold-200">
                        {formatIndonesianDate(formData.eventDate)}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-taupe-600 block mb-1.5">
                        Jenis Acara *
                      </label>
                      <select
                        value={formData.eventType}
                        onChange={(e) => setFormData({ ...formData, eventType: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                      >
                        <option value="Pernikahan (Mappacci,Akad & Resepsi)">Pernikahan (Mappacci, Akad &amp; Resepsi)</option>
                        <option value="Pernikahan (Akad & Resepsi)">Pernikahan (Akad &amp; Resepsi)</option>
                        <option value="Akad Nikah Saja">Akad Nikah Saja</option>
                        <option value="Resepsi Saja">Resepsi Saja</option>
                        <option value="Lamaran / Tunangan">Lamaran / Tunangan</option>
                        <option value="Mappacci Saja">Mappacci Saja</option>
                        <option value="After Wedding">After Wedding</option>
                        <option value="Wisuda / Pesta Lainnya">Wisuda / Pesta Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-taupe-600 block mb-1.5">
                        Jam Pengerjaan (WITA) *
                      </label>
                      <input
                        type="time"
                        required
                        value={formData.eventTime}
                        onChange={(e) => setFormData({ ...formData, eventTime: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                      />
                    </div>
                  </div>

                  {/* Unified Date Selection */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-taupe-600">
                        Pilih Tanggal Acara (Minimal H-{minBookingDays}) *
                      </label>
                      <input
                        type="date"
                        required
                        min={minDateStr}
                        value={formData.eventDate}
                        onChange={(e) => {
                          const nextDate = e.target.value;
                          setFormData({ ...formData, eventDate: nextDate });
                          if (nextDate && blockedDates.includes(nextDate)) {
                            error('Tanggal ini sedang ditutup dan tidak tersedia untuk pemesanan.');
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl bg-white border focus:outline-none text-xs text-taupe-900 ${
                          isSelectedDateBlocked
                            ? 'border-rose-500 focus:border-rose-600'
                            : 'border-champagne-300 focus:border-gold-500'
                        }`}
                      />
                    </div>

                    <PublicAvailabilityCalendar
                      selectedDate={formData.eventDate}
                      minBookingDays={minBookingDays}
                      onSelectDate={(dateStr) => setFormData({ ...formData, eventDate: dateStr })}
                    />

                    {formData.eventDate && (
                      <div className="space-y-1.5">
                        {!isSelectedDateBlocked && (
                          <p
                            className={`text-[11px] ${
                              getDaysDifference(formData.eventDate) < minBookingDays
                                ? 'text-rose-600 font-semibold'
                                : 'text-emerald-600 font-medium'
                            }`}
                          >
                            {getDaysDifference(formData.eventDate) < minBookingDays
                              ? `Tanggal terlalu dekat. Minimal H-${minBookingDays} sebelum acara.`
                              : `✓ Tanggal memenuhi syarat (${getDaysDifference(formData.eventDate)} hari sebelum acara).`}
                          </p>
                        )}

                        {isSelectedDateBlocked ? (
                          <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-[11px] flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <div>
                              <strong className="block font-semibold text-rose-950">Tanggal Tidak Tersedia:</strong>
                              Mohon maaf, tanggal ini sedang ditutup. Silakan pilih tanggal acara lain.
                            </div>
                          </div>
                        ) : dateConflicts.length > 0 ? (
                          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              <strong className="block font-semibold text-amber-950">Potensi Jadwal Padat:</strong>
                              Tanggal ini telah memiliki booking lain. Permintaan Anda tetap dapat diajukan untuk peninjauan jam oleh admin.
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>

                {/* Sub-card 2: Lokasi & Catatan Acara */}
                <div className="p-4 sm:p-5 rounded-2xl bg-ivory-50/70 border border-champagne-200 space-y-4">
                  <div className="flex items-center justify-between border-b border-champagne-200/80 pb-2.5">
                    <span className="text-xs font-serif font-semibold text-taupe-900 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-gold-600" />
                      <span>2. Lokasi Acara</span>
                    </span>
                    <span className="text-[11px] text-taupe-400 font-light">
                      Acuan estimasi transportasi
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-taupe-600 block mb-1.5">
                      Wilayah / Kota / Kabupaten *
                    </label>
                    <select
                      value={formData.eventCity}
                      onChange={(e) => setFormData({ ...formData, eventCity: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                    >
                      <option value="Kec. Balaesang">Kec. Balaesang</option>
                      <option value="Kec. Balaesang Tanjung">Kec. Balaesang Tanjung</option>
                      <option value="Kab. Donggala (Kecamatan Lainnya)">Kab. Donggala (Kecamatan Lainnya)</option>
                      <option value="Kota Palu">Kota Palu</option>
                      <option value="Kab. Sigi">Kab. Sigi</option>
                      <option value="Kab. Parigi Moutong">Kab. Parigi Moutong</option>
                      <option value="Wilayah Sekitarnya">Wilayah Sekitarnya (Sesuai Kesepakatan)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-taupe-600 block mb-1.5">
                      Alamat Lengkap Lokasi Acara *
                    </label>
                    <textarea
                      required
                      rows={2}
                      placeholder="Jl. / Nama Gedung / Perumahan / No. Rumah, RT/RW, Kelurahan, Kecamatan"
                      value={formData.eventAddress}
                      onChange={(e) => setFormData({ ...formData, eventAddress: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900 resize-none"
                    />
                  </div>

                  {/* Collapsible Optional Map Pin */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowMapPicker((prev) => !prev)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white border border-champagne-300 hover:border-gold-400 text-xs transition-colors"
                    >
                      <span className="flex items-center gap-2 font-medium text-taupe-800">
                        <MapPin className="w-3.5 h-3.5 text-gold-600" />
                        <span>
                          {formData.eventLat && formData.eventLng
                            ? 'Titik Lokasi Peta Sudah Ditandai'
                            : 'Tandai Titik Lokasi di Peta (Opsional)'}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-gold-700">
                        {showMapPicker ? 'Tutup Peta' : 'Buka Peta'}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {(showMapPicker || Boolean(formData.eventLat && formData.eventLng)) && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="pt-3">
                            <LocationPickerMap
                              lat={formData.eventLat}
                              lng={formData.eventLng}
                              mapUrl={formData.locationMapUrl}
                              onChange={({ lat, lng, mapUrl }) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  eventLat: lat,
                                  eventLng: lng,
                                  locationMapUrl: mapUrl !== undefined ? mapUrl : prev.locationMapUrl,
                                }))
                              }
                              heightClassName="h-52 sm:h-60"
                              helperText="Klik peta atau tekan 'Gunakan Lokasi Saat Ini' jika Anda sedang berada di lokasi acara."
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-taupe-600 block mb-1.5">
                      Catatan Acara (Opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Acara adat mulai 19.00 WITA, henna diharapkan selesai sebelum sore."
                      value={formData.eventNotes}
                      onChange={(e) => setFormData({ ...formData, eventNotes: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 3: DATA DIRI & REFERENSI DESAIN */}
          {currentStep === 3 && (
            <motion.div
              key="booking-step-3"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-8"
            >
              <div className="border-b border-champagne-200 pb-4">
                <span className="section-tag">Tahap 3 dari 4</span>
                <h2 className="font-serif text-2xl font-medium text-taupe-900">
                  Data Diri &amp; Referensi Desain
                </h2>
                <p className="text-xs text-taupe-500 font-light mt-1">
                  Lengkapi kontak WhatsApp aktif Anda dan unggah referensi motif jika sudah ada (opsional).
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-taupe-700 block mb-1.5">
                      Nama Lengkap *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Siti Nurhaliza"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-taupe-700 block mb-1.5">
                      Nomor WhatsApp Aktif *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="081234567890"
                      value={formData.whatsappNumber}
                      onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-taupe-700 block mb-1.5">
                    Email (Opsional)
                  </label>
                  <input
                    type="email"
                    placeholder="nama@email.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900"
                  />
                </div>
              </div>

              <div className="pt-6 border-t border-champagne-200 space-y-4">
                <div>
                  <h3 className="font-serif text-lg font-medium text-taupe-900 flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-gold-600" />
                    <span>Referensi Desain Henna (Opsional)</span>
                  </h3>
                  <p className="text-xs text-taupe-500 font-light mt-0.5">
                    Unggah hingga 5 foto motif atau foto gaun impian Anda (JPG/PNG/WEBP).
                  </p>
                </div>

                <label className="border-2 border-dashed border-champagne-300 rounded-2xl p-6 text-center cursor-pointer hover:border-gold-500 hover:bg-gold-50/30 transition-all flex flex-col items-center justify-center gap-2.5">
                  <div className="w-11 h-11 rounded-full bg-champagne-200 flex items-center justify-center text-gold-600">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-taupe-900">
                      Klik untuk memilih foto referensi desain
                    </p>
                    <p className="text-xs text-taupe-400 mt-0.5">
                      Otomatis dikompres agar cepat terkirim
                    </p>
                  </div>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                {referenceImages.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-taupe-700">
                      Foto yang Diunggah ({referenceImages.length} / 5):
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {referenceImages.map((img, idx) => (
                        <div key={idx} className="relative rounded-xl overflow-hidden aspect-square border border-champagne-200 group">
                          <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-md hover:bg-rose-700 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-taupe-700 block mb-1.5">
                    Catatan Desain &amp; Warna Pilihan (Opsional)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Ingin warna Maroon pekat dengan motif floral mandala, menyesuaikan gaun adat..."
                    value={formData.designNotes}
                    onChange={(e) => setFormData({ ...formData, designNotes: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-ivory-50 border border-champagne-300 focus:border-gold-500 focus:outline-none text-sm text-taupe-900 resize-none"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 4: RINGKASAN BIAYA, SYARAT & KIRIM */}
          {currentStep === 4 && (
            <motion.div
              key="booking-step-4"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <div className="border-b border-champagne-200 pb-4">
                <span className="section-tag">Tahap 4 dari 4</span>
                <h2 className="font-serif text-2xl font-medium text-taupe-900">
                  Ringkasan Biaya &amp; Kirim Permintaan
                </h2>
                <p className="text-xs text-taupe-500 font-light mt-1">
                  Periksa kembali rincian pesanan dan setujui ketentuan layanan sebelum mengirim.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-ivory-100/70 p-4 rounded-2xl border border-champagne-200 space-y-1">
                  <span className="text-xs uppercase tracking-wider text-taupe-400 font-semibold block">Pelanggan</span>
                  <p className="font-semibold text-taupe-900">{formData.fullName}</p>
                  <p className="text-xs text-taupe-600">WA: {formData.whatsappNumber}</p>
                  {formData.email && <p className="text-xs text-taupe-500">{formData.email}</p>}
                </div>

                <div className="bg-ivory-100/70 p-4 rounded-2xl border border-champagne-200 space-y-1">
                  <span className="text-xs uppercase tracking-wider text-taupe-400 font-semibold block">Acara &amp; Waktu</span>
                  <p className="font-semibold text-taupe-900">{formData.eventType}</p>
                  <p className="text-xs text-taupe-600">
                    {formData.eventDate} • Pukul {formData.eventTime} WITA
                  </p>
                  <p className="text-xs text-taupe-500 line-clamp-1">
                    {formData.eventAddress}, {formData.eventCity}
                  </p>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-champagne-300 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-taupe-800 pb-2 border-b border-champagne-200">
                  Rincian Biaya &amp; Ketentuan DP
                </h4>

                <div className="flex justify-between text-sm text-taupe-700">
                  <span>{selectedPackage.name}</span>
                  <span className="font-medium">{formatRupiah(packagePrice)}</span>
                </div>

                {formData.bridesmaidHands > 0 && (
                  <div className="flex justify-between text-xs text-taupe-600">
                    <span>Henna Bridesmaid ({formData.bridesmaidHands} tangan)</span>
                    <span>{formatRupiah(bridesmaidTotal)}</span>
                  </div>
                )}

                {formData.palmHands > 0 && (
                  <div className="flex justify-between text-xs text-taupe-600">
                    <span>Henna Telapak Tangan ({formData.palmHands} tangan)</span>
                    <span>{formatRupiah(palmTotal)}</span>
                  </div>
                )}

                <div className="flex justify-between text-xs text-taupe-500 italic">
                  <span>Biaya Transportasi ({formData.eventCity})</span>
                  <span>Menunggu Konfirmasi Admin</span>
                </div>

                <div className="pt-3 border-t border-champagne-200 flex justify-between text-base font-bold text-taupe-900">
                  <span>Estimasi Total Acara:</span>
                  <span className="font-serif text-lg">{formatRupiah(estimatedTotal)}</span>
                </div>

                <div className="mt-3 p-4 rounded-xl bg-gold-50 border border-gold-300/80 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold uppercase tracking-wider text-gold-700">
                      Down Payment (DP):
                    </span>
                    <span className="font-serif text-sm font-semibold text-gold-700">
                      Sesuai kesepakatan dengan Admin
                    </span>
                  </div>
                  <p className="text-[11px] text-taupe-600 font-light leading-relaxed">
                    *Jangan melakukan transfer pembayaran apapun sebelum permintaan booking disetujui oleh admin kami.
                  </p>
                </div>
              </div>

              <div className="bg-ivory-100 p-5 rounded-2xl border border-champagne-300 max-h-60 overflow-y-auto space-y-3.5 pr-2">
                {dynamicBookingTerms.map((term) => (
                  <div key={term.id} className="text-xs space-y-1">
                    <span className="font-bold text-taupe-900 block">
                      {term.id}. {term.title}
                    </span>
                    <p className="text-taupe-600 font-light leading-relaxed">
                      {term.text}
                    </p>
                  </div>
                ))}
              </div>

              <label className="flex items-start gap-3 p-4 rounded-xl bg-gold-50/60 border border-gold-300/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.termsAgreed}
                  onChange={(e) => setFormData({ ...formData, termsAgreed: e.target.checked })}
                  className="w-5 h-5 rounded border-gold-400 text-gold-600 focus:ring-gold-500 mt-0.5 shrink-0"
                />
                <span className="text-xs text-taupe-800 leading-relaxed font-medium">
                  Saya telah membaca, memahami, dan menyetujui seluruh syarat &amp; ketentuan Dita Henna Art di atas. Saya memahami bahwa pengajuan ini berstatus <strong>Request Booking</strong> yang menunggu persetujuan admin sebelum pembayaran DP dapat dilakukan.
                </span>
              </label>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Selected Package & Estimate Bar + Navigation Buttons */}
        <div className="pt-6 border-t border-champagne-200/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-ivory-100/90 border border-champagne-200 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-taupe-500">Paket:</span>
              <span className="font-semibold text-taupe-900">{selectedPackage.name}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-taupe-500">
                Total: <strong className="text-taupe-900">{formatRupiah(estimatedTotal)}</strong>
              </span>
              <span className="text-gold-700 font-semibold">
                DP: Sesuai Kesepakatan Admin
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={prevStep}
                className="btn-secondary text-xs sm:text-sm px-5 py-2.5 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>
            ) : (
              <div />
            )}

            {currentStep < 4 ? (
              <button
                type="button"
                onClick={nextStep}
                className="btn-gold text-xs sm:text-sm px-6 py-2.5 flex items-center gap-1.5"
              >
                <span>Lanjutkan</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting || !formData.termsAgreed}
                onClick={handleSubmitBooking}
                className="btn-gold text-xs sm:text-sm px-8 py-3 flex items-center gap-2 shadow-gold-glow disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Memproses Permintaan...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Kirim Permintaan Booking</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quick Availability Calendar Modal */}
      <AnimatePresence>
        {availabilityModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setAvailabilityModalOpen(false)}
            className="fixed inset-0 z-50 bg-taupe-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              data-lenis-prevent
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-ivory-50 rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4 border border-champagne-300 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-champagne-200 pb-3">
                <div>
                  <span className="badge-gold text-[10px]">Jadwal Studio</span>
                  <h3 className="font-serif text-lg font-medium text-taupe-900 mt-1">
                    Ketersediaan Tanggal Acara
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAvailabilityModalOpen(false)}
                  className="p-1.5 rounded-lg text-taupe-400 hover:text-taupe-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <PublicAvailabilityCalendar
                selectedDate={formData.eventDate}
                minBookingDays={minBookingDays}
                onSelectDate={(dateStr) => {
                  setFormData({ ...formData, eventDate: dateStr });
                  setAvailabilityModalOpen(false);
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

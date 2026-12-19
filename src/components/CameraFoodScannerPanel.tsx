import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Camera,
  Upload,
  RotateCcw,
  X,
  Sparkles,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Plus,
  ShieldCheck,
  Edit2,
  Info,
  RefreshCw,
  Database,
  Utensils,
} from 'lucide-react';
import {
  AnalyzedPlateComponent,
  AnalyzedPlateSession,
  FoodExtraIngredient,
  MacronutrientTargets,
  MealType,
  NutritionSafetyGuardReport,
  ProductCandidateOption,
  UserProfile,
  WeightState,
} from '../types';
import { STANDARD_EXTRAS_REGISTRY } from '../data/nutritionFoodRegistry';
import { searchFoodDatabaseSuggestions } from '../services/nutritionEngine';
import {
  CAMERA_PHOTO_PRIVACY_POLICY,
  addManualPlateComponent,
  buildConfirmedPhotoLoggedItems,
  getContextualAddOnsForComponent,
  prepareEphemeralPhotoPayload,
  recalculatePlateSessionTotals,
  reconcilePhotoAnalysisWithStartsetDB,
  recomputePlateComponentNutrition,
  requestEphemeralPhotoAnalysis,
  shouldHideRawCookedControl,
  updateComponentNameAndRematch,
} from '../services/cameraNutritionService';
import { StorageService } from '../services/storageService';

interface CameraFoodScannerPanelProps {
  user: UserProfile;
  selectedDate: string;
  defaultMealType: MealType;
  targets?: MacronutrientTargets;
  safetyGuard?: NutritionSafetyGuardReport;
  isEn: boolean;
  autoStartCamera?: boolean;
  launchKey?: number;
  onSavedSuccess: (updatedUser: UserProfile, count: number, totalCalories: number) => void;
  onCancelToManual: () => void;
}

type ScannerStep = 'capture' | 'starting_camera' | 'live_camera' | 'preview' | 'analyzing' | 'review';

export const CameraFoodScannerPanel: React.FC<CameraFoodScannerPanelProps> = ({
  user,
  selectedDate,
  defaultMealType,
  targets,
  safetyGuard,
  isEn,
  autoStartCamera = false,
  launchKey = 0,
  onSavedSuccess,
  onCancelToManual,
}) => {
  const [step, setStep] = useState<ScannerStep>(autoStartCamera ? 'starting_camera' : 'capture');
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [ephemeralFile, setEphemeralFile] = useState<File | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [session, setSession] = useState<AnalyzedPlateSession | null>(null);
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [editingNameDraft, setEditingNameDraft] = useState<string>('');
  const [openManualExtraForId, setOpenManualExtraForId] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  // Manual component adder inside Review step
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [addNameQuery, setAddNameQuery] = useState<string>('');
  const [addAmountStr, setAddAmountStr] = useState<string>('100');
  const [addUnit, setAddUnit] = useState<'g' | 'ml'>('g');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const isConfirmingRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (_e) {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const clearEphemeralPhotoMemory = () => {
    stopCameraStream();
    if (previewUrlRef.current) {
      try {
        URL.revokeObjectURL(previewUrlRef.current);
      } catch (_e) {}
      previewUrlRef.current = null;
    }
    setPreviewObjectUrl(null);
    setEphemeralFile(null);
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearEphemeralPhotoMemory();
    };
  }, []);

  useEffect(() => {
    if (step === 'live_camera' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [step]);

  const dbSuggestions = useMemo<ProductCandidateOption[]>(() => {
    const q = addNameQuery.trim();
    if (!showAddForm || q.length < 2) return [];
    return searchFoodDatabaseSuggestions(q, undefined, isEn ? 'en' : 'id', 6);
  }, [addNameQuery, showAddForm, isEn]);

  const renameDbSuggestions = useMemo<ProductCandidateOption[]>(() => {
    const q = editingNameDraft.trim();
    if (!editingNameId || q.length < 2) return [];
    return searchFoodDatabaseSuggestions(q, undefined, isEn ? 'en' : 'id', 5);
  }, [editingNameDraft, editingNameId, isEn]);

  const handleOpenLiveCamera = async () => {
    setCameraError(null);
    setAnalysisError(null);
    stopCameraStream();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraError(
        isEn
          ? 'Camera access is not supported in this browser or context. Please upload a photo from your gallery instead.'
          : 'Akses kamera langsung tidak didukung oleh browser/lingkungan ini. Silakan gunakan tombol Unggah dari Galeri.'
      );
      setStep('capture');
      return;
    }

    setStep('starting_camera');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch (_e) {}
        });
        return;
      }
      streamRef.current = stream;
      setStep('live_camera');
    } catch (err: any) {
      if (!isMountedRef.current) return;
      const errName = err?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setCameraError(
          isEn
            ? 'Camera permission was denied. Allow camera permission in browser settings or upload a photo from your gallery.'
            : 'Izin kamera ditolak. Izinkan akses kamera di pengaturan browser atau gunakan Unggah Foto dari Galeri.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setCameraError(
          isEn
            ? 'No camera device found on this device. Please upload a meal photo from your gallery.'
            : 'Kamera tidak ditemukan pada perangkat ini. Silakan unggah foto makanan dari galeri.'
        );
      } else {
        setCameraError(
          isEn
            ? 'Unable to start camera right now. Please upload a meal photo from your gallery.'
            : 'Kamera gagal dibuka saat ini. Silakan unggah foto makanan dari galeri.'
        );
      }
      setStep('capture');
    }
  };

  useEffect(() => {
    if (!autoStartCamera) return;
    clearEphemeralPhotoMemory();
    setSession(null);
    void handleOpenLiveCamera();
  }, [autoStartCamera, launchKey]);

  const handleSnapFromVideo = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setCameraError(
        isEn
          ? 'Camera frame is not ready yet. Wait a moment or upload from gallery.'
          : 'Layar kamera belum siap. Tunggu sebentar atau unggah dari galeri.'
      );
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        stopCameraStream();
        if (!blob) return;
        const captured = new File([blob], `meal_snap_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const objectUrl = URL.createObjectURL(captured);
        if (previewUrlRef.current) {
          URL.revokeObjectURL(previewUrlRef.current);
        }
        previewUrlRef.current = objectUrl;
        setPreviewObjectUrl(objectUrl);
        setEphemeralFile(captured);
        setCameraError(null);
        setAnalysisError(null);
        setStep('preview');
      },
      'image/jpeg',
      0.88
    );
  };

  const handleGalleryFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    stopCameraStream();
    setCameraError(null);
    setAnalysisError(null);
    const objectUrl = URL.createObjectURL(file);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = objectUrl;
    setPreviewObjectUrl(objectUrl);
    setEphemeralFile(file);
    setStep('preview');
  };

  const handleRetakePhoto = () => {
    clearEphemeralPhotoMemory();
    setSession(null);
    setAnalysisError(null);
    if (autoStartCamera) {
      void handleOpenLiveCamera();
    } else {
      setStep('capture');
    }
  };

  const handleCancelAll = () => {
    clearEphemeralPhotoMemory();
    setSession(null);
    setAnalysisError(null);
    setStep('capture');
    onCancelToManual();
  };

  const handleAnalyzePhoto = async () => {
    if (!ephemeralFile) return;
    setStep('analyzing');
    setAnalysisError(null);

    try {
      const payload = await prepareEphemeralPhotoPayload(ephemeralFile, 1024);
      const rawResponse = await requestEphemeralPhotoAnalysis({
        payload,
        language: isEn ? 'en' : 'id',
        mealType,
        user,
      });

      // Immediately release temporary photo bytes from RAM once Vision API completes
      clearEphemeralPhotoMemory();

      const reconciled = reconcilePhotoAnalysisWithStartsetDB(rawResponse, {
        user,
        lang: isEn ? 'en' : 'id',
        targets,
        safetyGuard,
      });

      setSession(reconciled);
      setEditingNameId(null);
      setOpenManualExtraForId(null);
      setShowAddForm(reconciled.components.length === 0);
      setStep('review');
    } catch (err: any) {
      setAnalysisError(
        err?.message ||
          (isEn
            ? 'Photo analysis failed. You can retry with a clearer photo or log food manually.'
            : 'Analisis foto gagal. Anda dapat mencoba ulang atau mencatat makanan secara manual.')
      );
      setStep('preview');
    }
  };

  const handleUpdateComponentAmount = (compId: string, nextAmountStr: string) => {
    if (!session) return;
    const parsed = parseFloat(nextAmountStr);
    const amount = Number.isFinite(parsed) && parsed > 0 ? Math.min(3000, Math.round(parsed)) : 1;
    const lang = isEn ? 'en' : 'id';

    const nextComponents = session.components.map((comp) => {
      if (comp.id !== compId) return comp;
      const changedFromInitialAi =
        comp.aiEstimatedAmount === undefined || amount !== comp.aiEstimatedAmount;
      return recomputePlateComponentNutrition(
        {
          ...comp,
          amount,
          isUserAdjusted: changedFromInitialAi ? true : Boolean(comp.isUserAdjusted),
        },
        lang
      );
    });
    setSession(
      recalculatePlateSessionTotals(
        {
          ...session,
          components: nextComponents,
        },
        lang
      )
    );
  };

  const handleToggleWeightState = (compId: string, nextState: WeightState) => {
    if (!session) return;
    const lang = isEn ? 'en' : 'id';
    const nextComponents = session.components.map((comp) =>
      comp.id === compId
        ? recomputePlateComponentNutrition(
            { ...comp, weightState: nextState, isUserAdjusted: true },
            lang
          )
        : comp
    );
    setSession(
      recalculatePlateSessionTotals(
        {
          ...session,
          components: nextComponents,
        },
        lang
      )
    );
  };

  const handleToggleOptionalExtra = (compId: string, extraRegId: string) => {
    if (!session) return;
    const reg = STANDARD_EXTRAS_REGISTRY.find((r) => r.id === extraRegId);
    if (!reg) return;
    const lang = isEn ? 'en' : 'id';

    const nextComponents = session.components.map((comp) => {
      if (comp.id !== compId) return comp;
      const currentExtras = Array.isArray(comp.extras) ? comp.extras : [];
      const exists = currentExtras.some((ex) => ex.extraId === extraRegId);

      let nextExtras: FoodExtraIngredient[];
      if (exists) {
        nextExtras = currentExtras.filter((ex) => ex.extraId !== extraRegId);
      } else {
        const factor = reg.defaultGrams / 100;
        nextExtras = [
          ...currentExtras,
          {
            id: `extra_${compId}_${reg.id}`,
            extraId: reg.id,
            name: reg.nameId,
            nameEn: reg.nameEn,
            type: reg.type,
            amountGrams: reg.defaultGrams,
            caloriesKcal: Math.round(reg.per100g.caloriesKcal * factor),
            proteinG: Number((reg.per100g.proteinG * factor).toFixed(1)),
            carbsG: Number((reg.per100g.carbsG * factor).toFixed(1)),
            fatG: Number((reg.per100g.fatG * factor).toFixed(1)),
            fiberG: Number((reg.per100g.fiberG * factor).toFixed(1)),
          },
        ];
      }

      return recomputePlateComponentNutrition(
        { ...comp, extras: nextExtras, isUserAdjusted: true },
        lang
      );
    });

    setSession(
      recalculatePlateSessionTotals(
        {
          ...session,
          components: nextComponents,
        },
        lang
      )
    );
  };

  const handleCommitRenameComponent = (compId: string, overrideName?: string) => {
    if (!session) return;
    const trimmed = (overrideName ?? editingNameDraft).trim();
    if (!trimmed) {
      setEditingNameId(null);
      return;
    }
    const lang = isEn ? 'en' : 'id';

    const nextComponents = session.components.map((comp) =>
      comp.id === compId ? updateComponentNameAndRematch(comp, trimmed, user, lang) : comp
    );
    setSession(
      recalculatePlateSessionTotals(
        {
          ...session,
          components: nextComponents,
        },
        lang
      )
    );
    setEditingNameId(null);
  };

  const handleRemoveComponent = (compId: string) => {
    if (!session) return;
    const lang = isEn ? 'en' : 'id';
    const nextComponents = session.components.filter((c) => c.id !== compId);
    setSession(
      recalculatePlateSessionTotals(
        {
          ...session,
          components: nextComponents,
        },
        lang
      )
    );
  };

  const handleApplySafeAlternative = (comp: AnalyzedPlateComponent) => {
    if (!session || !comp.safeAlternative) return;
    const lang = isEn ? 'en' : 'id';
    const replacement = addManualPlateComponent({
      query: comp.safeAlternative.foodName,
      amount: comp.safeAlternative.portionGrams || comp.amount,
      unit: comp.safeAlternative.unit || comp.unit,
      user,
      lang,
    });

    const nextComponents = session.components.map((c) => (c.id === comp.id ? replacement : c));
    setSession(
      recalculatePlateSessionTotals(
        {
          ...session,
          components: nextComponents,
        },
        lang
      )
    );
  };

  const handleAddMissedComponent = () => {
    if (!session) return;
    const trimmed = addNameQuery.trim();
    if (!trimmed) return;
    const parsedAmount = parseFloat(addAmountStr);
    const safeAmount =
      Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.min(3000, Math.round(parsedAmount)) : 100;
    const lang = isEn ? 'en' : 'id';

    const added = addManualPlateComponent({
      query: trimmed,
      amount: safeAmount,
      unit: addUnit,
      user,
      lang,
    });

    const nextComponents = [...session.components, added];
    setSession(
      recalculatePlateSessionTotals(
        {
          ...session,
          components: nextComponents,
        },
        lang
      )
    );
    setAddNameQuery('');
    setAddAmountStr('100');
    setShowAddForm(false);
  };

  const handleConfirmAndSave = () => {
    if (!session || session.components.length === 0 || isConfirmingRef.current) return;
    isConfirmingRef.current = true;
    setIsConfirming(true);

    try {
      const itemsToSave = buildConfirmedPhotoLoggedItems({
        session,
        mealType,
        lang: isEn ? 'en' : 'id',
      });

      const { user: updatedUser } = StorageService.saveFoodItemsBatch(
        itemsToSave,
        selectedDate,
        session.confirmationId
      );

      clearEphemeralPhotoMemory();
      const totalCals = session.totalCalories;
      const count = itemsToSave.length;
      setSession(null);
      setStep('capture');

      if (updatedUser) {
        onSavedSuccess(updatedUser, count, totalCals);
      }
    } finally {
      isConfirmingRef.current = false;
      setIsConfirming(false);
    }
  };

  const roleLabels: Record<AnalyzedPlateComponent['role'], { id: string; en: string }> = {
    main: { id: 'Utama', en: 'Main' },
    side: { id: 'Pendamping', en: 'Side' },
    sauce_topping: { id: 'Saus / Topping', en: 'Sauce / Topping' },
    beverage: { id: 'Minuman', en: 'Beverage' },
  };

  return (
    <div className="space-y-4">
      {/* Hidden gallery file input (no capture attribute so users can pick gallery cleanly on mobile too) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="hidden"
        onChange={handleGalleryFileSelected}
      />

      {/* Transparent Zero-Retention Privacy Notice (placed below viewfinder in direct camera mode so live camera opens top-and-center) */}
      {!(autoStartCamera && (step === 'starting_camera' || step === 'live_camera')) && (
        <div className="p-3.5 rounded-2xl bg-[#EAF1FB]/70 dark:bg-[#163063]/35 border border-[#BFDBFE] dark:border-[#3B82F6]/30 flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-[#202938] dark:text-[#E2EAF6]">
            <span className="font-bold block">
              {isEn ? 'Zero-Retention Photo Privacy' : 'Privasi Foto Tanpa Penyimpanan (Zero-Retention)'}
            </span>
            <p className="text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
              {isEn ? CAMERA_PHOTO_PRIVACY_POLICY.en : CAMERA_PHOTO_PRIVACY_POLICY.id}
            </p>
          </div>
        </div>
      )}

      {/* STEP 1: CAPTURE SELECTION */}
      {step === 'capture' && (
        <div className="p-5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>{isEn ? 'Scan Meal Photo' : 'Scan Foto Makanan'}</span>
            </h3>
            <p className="text-xs text-[#687386] dark:text-[#8FA2BE]">
              {isEn
                ? 'Snap or upload your plate to estimate nutrition before saving.'
                : 'Ambil atau unggah foto makanan untuk estimasi gizi instan.'}
            </p>
          </div>

          {cameraError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5 flex-1">
                <p className="leading-relaxed">{cameraError}</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  {isEn ? 'Choose Photo from Gallery →' : 'Pilih Foto dari Galeri Sekarang →'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleOpenLiveCamera}
              className="min-h-[52px] py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
            >
              <Camera className="w-4 h-4" />
              <span>{isEn ? 'Take Photo with Camera' : 'Ambil Foto dengan Kamera'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[52px] py-3 px-4 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] hover:border-[#2563EB] text-[#202938] dark:text-[#F8FAFC] font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
              <span>{isEn ? 'Upload from Gallery' : 'Unggah Foto dari Galeri'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#687386] dark:text-[#8FA2BE]">
            <span>
              {isEn ? 'Tip: Use bright overhead lighting.' : 'Tips: Foto dari atas dengan cahaya cukup.'}
            </span>
            <button
              type="button"
              onClick={onCancelToManual}
              className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
            >
              {isEn ? 'Use Manual Form' : 'Kembali ke Form Manual'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 1B: STARTING LIVE CAMERA (direct launch without intermediate menu) */}
      {step === 'starting_camera' && (
        <div
          data-testid="camera-starting-state"
          className="p-4 rounded-2xl bg-[#081020] border border-[#223457] space-y-3"
        >
          <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3] max-h-[360px] flex flex-col items-center justify-center gap-3 text-white p-4 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-[#60A5FA]" />
            <span className="text-xs font-semibold">
              {isEn ? 'Opening camera...' : 'Membuka kamera...'}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                setStep('capture');
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#152340] border border-[#223457] text-xs font-semibold text-[#E2EAF6] hover:bg-[#1B2D52] flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{isEn ? 'Cancel' : 'Batal'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#152340] border border-[#223457] text-xs font-semibold text-[#E2EAF6] hover:bg-[#1B2D52] flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#60A5FA]" />
              <span>{isEn ? 'Upload from Gallery' : 'Unggah dari Galeri'}</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: LIVE CAMERA VIEWFINDER */}
      {step === 'live_camera' && (
        <div
          data-testid="camera-live-viewfinder"
          className="p-4 rounded-2xl bg-[#081020] border border-[#223457] space-y-3"
        >
          <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3] max-h-[360px] flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <div className="pointer-events-none absolute inset-4 border border-white/30 rounded-xl" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  setStep('capture');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#152340] border border-[#223457] text-xs font-semibold text-[#E2EAF6] hover:bg-[#1B2D52] flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>{isEn ? 'Cancel Camera' : 'Tutup Kamera'}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#152340] border border-[#223457] text-xs font-semibold text-[#E2EAF6] hover:bg-[#1B2D52] flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#60A5FA]" />
                <span>{isEn ? 'Gallery' : 'Galeri'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSnapFromVideo}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-bold text-white flex items-center gap-2 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>{isEn ? 'Capture Meal Photo' : 'Ambil Foto'}</span>
            </button>
          </div>
        </div>
      )}

      {autoStartCamera && (step === 'starting_camera' || step === 'live_camera') && (
        <div className="p-3.5 rounded-2xl bg-[#EAF1FB]/70 dark:bg-[#163063]/35 border border-[#BFDBFE] dark:border-[#3B82F6]/30 flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-[#202938] dark:text-[#E2EAF6]">
            <span className="font-bold block">
              {isEn ? 'Zero-Retention Photo Privacy' : 'Privasi Foto Tanpa Penyimpanan (Zero-Retention)'}
            </span>
            <p className="text-xs text-[#475569] dark:text-[#B0C0D8] leading-relaxed">
              {isEn ? CAMERA_PHOTO_PRIVACY_POLICY.en : CAMERA_PHOTO_PRIVACY_POLICY.id}
            </p>
          </div>
        </div>
      )}

      {/* STEP 3 & 4: PREVIEW OR ANALYZING */}
      {(step === 'preview' || step === 'analyzing') && previewObjectUrl && (
        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC]">
              {step === 'analyzing'
                ? isEn
                  ? 'Analyzing plate components...'
                  : 'Menganalisis komponen makanan...'
                : isEn
                ? 'Photo Preview (Temporary in Memory)'
                : 'Preview Foto (Sementara di Memori)'}
            </span>
            <span className="text-xs text-[#687386] dark:text-[#8FA2BE]">
              {isEn ? 'Not saved to storage' : 'Tidak disimpan ke memori permanen'}
            </span>
          </div>

          <div className="relative rounded-xl overflow-hidden border border-[#C8D3E2] dark:border-[#243B61] bg-black/5 dark:bg-black/30 max-h-[300px] flex items-center justify-center">
            <img
              src={previewObjectUrl}
              alt={isEn ? 'Temporary meal photo preview' : 'Preview sementara foto makanan'}
              className="max-h-[300px] w-auto object-contain"
            />
            {step === 'analyzing' && (
              <div className="absolute inset-0 bg-black/55 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-white p-4 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#60A5FA]" />
                <span className="text-xs font-semibold">
                  {isEn
                    ? 'Identifying foods, ingredients, and estimated grams...'
                    : 'Mengidentifikasi jenis makanan, komponen piring, dan perkiraan porsi...'}
                </span>
              </div>
            )}
          </div>

          {analysisError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{analysisError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={step === 'analyzing'}
                onClick={handleRetakePhoto}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] text-xs font-semibold text-[#202938] dark:text-[#E2EAF6] hover:bg-slate-50 dark:hover:bg-[#1B2D52] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEn ? 'Retake' : 'Ambil Ulang'}</span>
              </button>

              <button
                type="button"
                disabled={step === 'analyzing'}
                onClick={handleCancelAll}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isEn ? 'Cancel' : 'Batalkan'}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={step === 'analyzing'}
              onClick={handleAnalyzePhoto}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {step === 'analyzing' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{isEn ? 'Analyze Meal Photo' : 'Analisis Foto Makanan (AI)'}</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: INTERACTIVE REVIEW & USER CONFIRMATION */}
      {step === 'review' && session && (
        <div className="space-y-4">
          {/* User Estimate Adjustment Guidance Header */}
          <div className="p-3.5 rounded-2xl bg-[#EAF1FB]/65 dark:bg-[#10203F] border border-[#BFDBFE] dark:border-[#223A66] space-y-0.5">
            <h3 className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC]">
              {isEn ? 'Review & Adjust Estimates' : 'Periksa & Sesuaikan Porsi'}
            </h3>
            <p className="text-xs text-[#475569] dark:text-[#B0C0D8]">
              {isEn ? 'Verify grams before saving.' : 'Pastikan gram porsi sudah sesuai sebelum simpan.'}
            </p>
          </div>

          {/* Quality / Uncertainty / Communal / Safety Guard Banner */}
          {(session.imageQualityIssues.length > 0 ||
            (session.portionWarnings && session.portionWarnings.length > 0) ||
            session.hasUncertainPortion ||
            session.requiresPortionConfirmation ||
            session.portionUncertaintyReason ||
            session.safetyGuardNotice) && (
            <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold block">
                    {session.recognitionStatus === 'non_food'
                      ? isEn
                        ? 'Non-Food Image Detected'
                        : 'Bukan Foto Makanan'
                      : session.recognitionStatus === 'blurry'
                      ? isEn
                        ? 'Photo Looks Blurry'
                        : 'Foto Terlihat Buram'
                      : session.recognitionStatus === 'poor_lighting'
                      ? isEn
                        ? 'Poor Lighting Detected'
                        : 'Pencahayaan Foto Kurang Baik'
                      : session.recognitionStatus === 'unrecognized'
                      ? isEn
                        ? 'Food Could Not Be Recognized Clearly'
                        : 'Makanan Tidak Dapat Dikenali dengan Jelas'
                      : session.portionScope === 'communal_platter' ||
                        session.portionScope === 'buffet_container'
                      ? isEn
                        ? 'Shared / Buffet Portion Detected — Adjust to Your Plate'
                        : 'Porsi Bersama / Prasmanan Terdeteksi — Sesuaikan ke Porsi Anda'
                      : isEn
                      ? 'Visual Portion Estimate — Please Verify Before Saving'
                      : 'Estimasi Visual — Harap Periksa Porsi Sebelum Simpan'}
                  </span>
                  {session.imageQualityIssues.map((issue, idx) => (
                    <p key={`iq_${idx}`} className="leading-relaxed">
                      • {issue}
                    </p>
                  ))}
                  {session.portionWarnings &&
                    session.portionWarnings.map((warn, idx) => (
                      <p key={`pw_${idx}`} className="leading-relaxed font-medium">
                        • {warn}
                      </p>
                    ))}
                  {session.portionUncertaintyReason && (
                    <p className="text-xs leading-relaxed">{session.portionUncertaintyReason}</p>
                  )}
                  {session.safetyGuardNotice && (
                    <p className="text-xs font-medium text-amber-950 dark:text-amber-100 leading-relaxed">
                      • {session.safetyGuardNotice}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Dish Overview + Meal Slot + Totals Summary */}
          <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                  {session.dishSummary}
                </span>
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                  {session.countryMatchedLabel
                    ? isEn
                      ? `Profile dietary context: ${session.countryMatchedLabel}`
                      : `Konteks negara profil: ${session.countryMatchedLabel}`
                    : isEn
                    ? 'International balanced nutrition matching'
                    : 'Pencocokan nutrisi standar internasional'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="camera-meal-type-select"
                  className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE]"
                >
                  {isEn ? 'Meal:' : 'Waktu:'}
                </label>
                <select
                  id="camera-meal-type-select"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="min-h-[38px] px-2.5 py-1 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]"
                >
                  <option value="breakfast">{isEn ? 'Breakfast' : 'Sarapan'}</option>
                  <option value="lunch">{isEn ? 'Lunch' : 'Makan Siang'}</option>
                  <option value="dinner">{isEn ? 'Dinner' : 'Makan Malam'}</option>
                  <option value="snack">{isEn ? 'Snack' : 'Camilan'}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1.5 sm:gap-2 pt-2 border-t border-[#C8D3E2] dark:border-[#243B61] text-center">
              <div className="p-2 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#243B61]">
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                  {isEn ? 'Calories' : 'Kalori'}
                </span>
                <span className="text-sm font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {session.totalCalories}
                </span>
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">kkal</span>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#243B61]">
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">Protein</span>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {session.totalProteinG}g
                </span>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#243B61]">
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                  {isEn ? 'Carbs' : 'Karbo'}
                </span>
                <span className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC] tabular-nums">
                  {session.totalCarbsG}g
                </span>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#243B61]">
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                  {isEn ? 'Fat' : 'Lemak'}
                </span>
                <span className="text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  {session.totalFatG}g
                </span>
              </div>
              <div className="p-2 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#243B61]">
                <span className="text-xs text-[#687386] dark:text-[#8FA2BE] block">
                  {isEn ? 'Fiber' : 'Serat'}
                </span>
                <span className="text-sm font-bold text-[#687386] dark:text-[#B0C0D8] tabular-nums">
                  {session.totalFiberG}g
                </span>
              </div>
            </div>
          </div>

          {/* Identified Components List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] flex items-center gap-1.5">
                <Utensils className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>
                  {isEn
                    ? `Detected Plate Components (${session.components.length})`
                    : `Komponen Makanan Teridentifikasi (${session.components.length})`}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isEn ? 'Add Missed Item' : 'Tambah Komponen Terlewat'}</span>
              </button>
            </div>

            {session.components.length === 0 && (
              <div className="p-4 rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#334155] text-center space-y-2 text-xs text-[#687386] dark:text-[#8FA2BE]">
                <p>
                  {isEn
                    ? 'No food components could be confirmed from this photo. Retake a clearer photo or add components manually below.'
                    : 'Belum ada komponen makanan yang dapat dikonfirmasi dari foto ini. Ambil foto ulang lebih jelas atau tambahkan komponen secara manual di bawah.'}
                </p>
              </div>
            )}

            {session.components.map((comp) => {
              const hasConflict =
                comp.allergyConflicts.length > 0 ||
                comp.dislikeConflicts.length > 0 ||
                comp.plantBasedConflict;
              const hideRawCooked = shouldHideRawCookedControl(comp);
              const addOnsPlan = getContextualAddOnsForComponent(comp);
              const activeExtraIds = new Set((comp.extras || []).map((ex) => ex.extraId));
              const activeManualButtons = addOnsPlan.manualAddOnOptions.filter((opt) =>
                activeExtraIds.has(opt.extraId)
              );
              const remainingManualOptions = addOnsPlan.manualAddOnOptions.filter(
                (opt) => !activeExtraIds.has(opt.extraId)
              );
              const displayedAddOnButtons = [
                ...addOnsPlan.recommendedQuickAddOns,
                ...activeManualButtons,
              ];
              const showAddOnsSection =
                comp.detectedFoodKey !== 'air_putih' &&
                (displayedAddOnButtons.length > 0 ||
                  remainingManualOptions.length > 0 ||
                  addOnsPlan.hasIncludedPreparationExtras);
              return (
                <div
                  key={comp.id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#243B61] space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 flex-1 min-w-[200px]">
                      {editingNameId === comp.id ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingNameDraft}
                              onChange={(e) => setEditingNameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleCommitRenameComponent(comp.id);
                                if (e.key === 'Escape') setEditingNameId(null);
                              }}
                              className="flex-1 min-h-[38px] px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#081020] border border-[#2563EB] text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleCommitRenameComponent(comp.id)}
                              className="min-h-[38px] px-3 py-1 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                            >
                              {isEn ? 'Apply' : 'Terapkan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingNameId(null)}
                              className="min-h-[38px] px-2.5 py-1 rounded-lg border border-[#C8D3E2] dark:border-[#2B436B] text-xs text-[#687386] dark:text-[#8FA2BE] cursor-pointer"
                            >
                              {isEn ? 'Cancel' : 'Batal'}
                            </button>
                          </div>
                          {renameDbSuggestions.length > 0 && (
                            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#2B436B] divide-y divide-[#D2DCE9] dark:divide-[#243B61] max-h-36 overflow-y-auto">
                              {renameDbSuggestions.map((s) => (
                                <button
                                  key={s.foodKey}
                                  type="button"
                                  onClick={() => handleCommitRenameComponent(comp.id, s.displayName)}
                                  className="w-full text-left px-3 py-2 text-xs hover:bg-[#EAF1FB] dark:hover:bg-[#163063] flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <span className="font-medium text-[#202938] dark:text-[#F8FAFC] truncate">
                                    {s.displayName}
                                  </span>
                                  <span className="text-xs text-[#687386] dark:text-[#8FA2BE] shrink-0 tabular-nums">
                                    {s.caloriesPer100} kkal/{s.unitLabel}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC]">
                            {comp.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNameId(comp.id);
                              setEditingNameDraft(comp.name);
                            }}
                            className="p-1 rounded-md text-[#687386] dark:text-[#8FA2BE] hover:text-[#2563EB] dark:hover:text-[#60A5FA] cursor-pointer"
                            title={isEn ? 'Edit component name' : 'Ubah nama komponen'}
                            aria-label={isEn ? `Edit ${comp.name}` : `Ubah ${comp.name}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#687386] dark:text-[#8FA2BE]">
                        <span className="font-medium text-[#315B96] dark:text-[#60A5FA]">
                          {isEn ? roleLabels[comp.role].en : roleLabels[comp.role].id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            comp.isUserAdjusted
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-[#475569] dark:text-[#B0C0D8]'
                          }
                        >
                          {comp.isUserAdjusted
                            ? isEn
                              ? 'Adjusted by user'
                              : 'Disesuaikan pengguna'
                            : isEn
                            ? 'AI Estimate'
                            : 'Estimasi AI'}
                        </span>
                        {comp.aiEstimatedAmount !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {isEn
                                ? `Initial AI weight: ${comp.aiEstimatedAmount}${comp.unit}`
                                : `Estimasi awal AI: ${comp.aiEstimatedAmount}${comp.unit}`}
                            </span>
                          </>
                        )}
                        {!hideRawCooked && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {comp.weightState === 'raw'
                                ? isEn
                                  ? 'Raw'
                                  : 'Mentah'
                                : isEn
                                ? 'Cooked'
                                : 'Matang'}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Database className="w-3 h-3" />
                          <span>{comp.sourceLabel}</span>
                        </span>
                        {comp.matchedDbItemName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#475569] dark:text-[#B0C0D8]">
                              {isEn ? 'Matched' : 'Referensi'}: {comp.matchedDbItemName}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            comp.portionConfidence === 'low'
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : ''
                          }
                        >
                          {comp.portionConfidence === 'low'
                            ? isEn
                              ? 'Low portion certainty — verify weight'
                              : 'Porsi perkiraan kasar — cek gram'
                            : comp.portionConfidence === 'medium'
                            ? isEn
                              ? 'Moderate estimate'
                              : 'Estimasi porsi sedang'
                            : isEn
                            ? 'Clear visual portion'
                            : 'Estimasi porsi cukup jelas'}
                        </span>
                      </div>
                    </div>

                    {/* Portion Gram/ML Input + Delete */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={3000}
                          value={comp.amount}
                          onChange={(e) => handleUpdateComponentAmount(comp.id, e.target.value)}
                          aria-label={`${comp.name} (${comp.unit})`}
                          className="w-20 min-h-[38px] px-2.5 py-1 rounded-xl bg-[#F8FAFC] dark:bg-[#081020] border border-[#C8D3E2] dark:border-[#2B436B] text-xs font-bold text-[#202938] dark:text-[#F8FAFC] text-right tabular-nums"
                        />
                        <span className="text-xs font-semibold text-[#687386] dark:text-[#8FA2BE]">
                          {comp.unit}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveComponent(comp.id)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                        title={isEn ? 'Remove wrong component' : 'Hapus komponen'}
                        aria-label={isEn ? `Remove ${comp.name}` : `Hapus ${comp.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Live Component Macros */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569] dark:text-[#B0C0D8] tabular-nums">
                    <span className="font-bold text-[#202938] dark:text-[#F8FAFC]">
                      {comp.caloriesKcal} kkal
                    </span>
                    <span>P: {comp.proteinG}g</span>
                    <span>{isEn ? 'C' : 'K'}: {comp.carbsG}g</span>
                    <span>{isEn ? 'F' : 'L'}: {comp.fatG}g</span>
                    <span>{isEn ? 'Fiber' : 'Serat'}: {comp.fiberG}g</span>
                  </div>

                  {/* Hidden Ingredient Transparency + Raw/Cooked & Optional Extras Controls */}
                  <div className="pt-1.5 border-t border-[#F1F5F9] dark:border-[#1A2A4A] space-y-2">
                    {comp.hiddenIngredientSummary && (
                      <p
                        className={`text-xs leading-relaxed ${
                          comp.hiddenIngredientStatus === 'needs_confirmation'
                            ? 'text-amber-700 dark:text-amber-300 font-medium'
                            : 'text-[#687386] dark:text-[#8FA2BE]'
                        }`}
                      >
                        {comp.hiddenIngredientSummary}
                      </p>
                    )}

                    {(!hideRawCooked || showAddOnsSection) && (
                      <div className="space-y-1.5">
                        {!hideRawCooked && (
                          <div className="flex flex-wrap items-center gap-2">
                            <div
                              className="inline-flex items-center p-0.5 rounded-lg bg-[#F1F5F9] dark:bg-[#081020] border border-[#C8D3E2] dark:border-[#243B61]"
                              role="group"
                              aria-label={isEn ? 'Weight state' : 'Kondisi bahan'}
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleWeightState(comp.id, 'cooked')}
                                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                                  (comp.weightState || 'cooked') === 'cooked'
                                    ? 'bg-white dark:bg-[#163063] text-[#202938] dark:text-white shadow-xs'
                                    : 'text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-white'
                                }`}
                              >
                                {isEn ? 'Cooked' : 'Matang'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleWeightState(comp.id, 'raw')}
                                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                                  comp.weightState === 'raw'
                                    ? 'bg-white dark:bg-[#163063] text-[#202938] dark:text-white shadow-xs'
                                    : 'text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-white'
                                }`}
                              >
                                {isEn ? 'Raw' : 'Mentah'}
                              </button>
                            </div>
                          </div>
                        )}

                        {showAddOnsSection && (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                              <span className="font-semibold text-[#475569] dark:text-[#B0C0D8]">
                                {isEn
                                  ? 'Additions beyond initial estimate'
                                  : 'Tambahan di luar estimasi awal'}
                              </span>
                              {addOnsPlan.hasIncludedPreparationExtras && (
                                <span className="text-[#687386] dark:text-[#8FA2BE]">
                                  · {isEn ? addOnsPlan.includedNoticeEn : addOnsPlan.includedNoticeId}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {displayedAddOnButtons.map((opt) => {
                                const isActive = activeExtraIds.has(opt.extraId);
                                return (
                                  <button
                                    key={opt.extraId}
                                    type="button"
                                    onClick={() => handleToggleOptionalExtra(comp.id, opt.extraId)}
                                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                                      isActive
                                        ? 'bg-[#2563EB]/10 border-[#2563EB] text-[#1D4ED8] dark:bg-[#2563EB]/25 dark:border-[#60A5FA] dark:text-[#93C5FD]'
                                        : 'bg-[#F8FAFC] dark:bg-[#0B1426] border-[#C8D3E2] dark:border-[#2B436B] text-[#475569] dark:text-[#B0C0D8] hover:border-[#2563EB]/60'
                                    }`}
                                  >
                                    {isEn ? opt.chipLabelEn : opt.chipLabelId}
                                  </button>
                                );
                              })}

                              {remainingManualOptions.length > 0 && (
                                openManualExtraForId === comp.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <select
                                      aria-label={
                                        isEn
                                          ? `Add manual extra for ${comp.name}`
                                          : `Pilih tambahan manual untuk ${comp.name}`
                                      }
                                      defaultValue=""
                                      onChange={(e) => {
                                        const chosen = e.target.value;
                                        if (chosen) {
                                          handleToggleOptionalExtra(comp.id, chosen);
                                        }
                                        setOpenManualExtraForId(null);
                                      }}
                                      className="min-h-[34px] px-2 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#2563EB] text-xs font-medium text-[#202938] dark:text-[#F8FAFC]"
                                    >
                                      <option value="">
                                        {isEn ? 'Select manual add-on...' : 'Pilih tambahan manual...'}
                                      </option>
                                      {remainingManualOptions.map((opt) => (
                                        <option key={opt.extraId} value={opt.extraId}>
                                          {isEn ? opt.fullLabelEn : opt.fullLabelId}
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() => setOpenManualExtraForId(null)}
                                      className="min-h-[34px] px-2 py-1 rounded-lg text-xs text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-white cursor-pointer"
                                      aria-label={isEn ? 'Close add-on picker' : 'Tutup pilihan tambahan'}
                                    >
                                      ×
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setOpenManualExtraForId(comp.id)}
                                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-dashed border-[#CBD5E1] dark:border-[#334155] text-xs font-medium text-[#687386] dark:text-[#8FA2BE] hover:text-[#2563EB] dark:hover:text-[#60A5FA] hover:border-[#2563EB]/60 transition cursor-pointer"
                                  >
                                    {isEn ? '+ Other add-on' : '+ Tambahan lain'}
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Allergy / Dislike / Halal Advisory + Safe Replacement CTA */}
                  {(hasConflict || comp.halalAlert !== 'clear') && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
                      {comp.allergyConflicts.length > 0 && (
                        <p className="font-semibold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            {isEn
                              ? `Allergy flag (${comp.allergyConflicts.join(', ')})`
                              : `Peringatan alergen (${comp.allergyConflicts.join(', ')})`}
                          </span>
                        </p>
                      )}
                      {comp.dislikeConflicts.length > 0 && (
                        <p className="flex items-center gap-1.5">
                          <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            {isEn
                              ? `Matches your disliked list: ${comp.dislikeConflicts.join(', ')}`
                              : `Sesuai daftar bahan kurang disukai: ${comp.dislikeConflicts.join(', ')}`}
                          </span>
                        </p>
                      )}
                      {comp.plantBasedConflict && (
                        <p className="flex items-center gap-1.5">
                          <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            {isEn
                              ? 'May contain animal ingredients (plant-based preference active).'
                              : 'Kemungkinan mengandung bahan hewani (preferensi plant-based aktif).'}
                          </span>
                        </p>
                      )}
                      {comp.halalAlert === 'non_halal_warning' && (
                        <p className="font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {comp.halalReason ||
                              (isEn
                                ? 'Potentially non-halal ingredient (pork/alcohol).'
                                : 'Potensi bahan non-halal (babi/alkohol).')}
                          </span>
                        </p>
                      )}
                      {comp.halalAlert === 'verify_source' && (
                        <p className="flex items-center gap-1.5">
                          <Info className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {comp.halalReason ||
                              (isEn
                                ? 'Verify halal status of sauce/broth/meat source.'
                                : 'Verifikasi status halal sumber daging/kaldu/saus hidangan ini.')}
                          </span>
                        </p>
                      )}
                      {comp.safeAlternative && (
                        <button
                          type="button"
                          onClick={() => handleApplySafeAlternative(comp)}
                          className="text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>
                            {isEn
                              ? `Replace with safe halal option: ${comp.safeAlternative.foodName}`
                              : `Ganti dengan alternatif aman halal: ${comp.safeAlternative.foodName}`}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Inline Missed Component Adder */}
            {showAddForm && (
              <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#2563EB]/40 space-y-3">
                <span className="text-xs font-bold text-[#202938] dark:text-[#F8FAFC] block">
                  {isEn ? 'Add Missed Plate Component' : 'Tambahkan Komponen yang Terlewat'}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-6 relative">
                    <input
                      type="text"
                      value={addNameQuery}
                      onChange={(e) => setAddNameQuery(e.target.value)}
                      placeholder={
                        isEn
                          ? 'e.g., Boiled egg, White rice, Grilled chicken'
                          : 'Misal: Telur rebus, Nasi putih, Ayam panggang'
                      }
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] text-xs text-[#202938] dark:text-[#F8FAFC]"
                    />
                    {dbSuggestions.length > 0 && (
                      <div className="mt-1 rounded-xl bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] shadow-lg divide-y divide-[#D2DCE9] dark:divide-[#243B61] max-h-40 overflow-y-auto">
                        {dbSuggestions.map((s) => (
                          <button
                            key={s.foodKey}
                            type="button"
                            onClick={() => {
                              setAddNameQuery(s.displayName);
                              setAddUnit(s.unitLabel === '100ml' ? 'ml' : 'g');
                            }}
                            className="w-full text-left px-3 py-2 text-xs hover:bg-[#EAF1FB] dark:hover:bg-[#163063] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="font-medium text-[#202938] dark:text-[#F8FAFC] truncate">
                              {s.displayName}
                            </span>
                            <span className="text-xs text-[#687386] dark:text-[#8FA2BE] shrink-0 tabular-nums">
                              {s.caloriesPer100} kkal/{s.unitLabel}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-3 flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      max={3000}
                      value={addAmountStr}
                      onChange={(e) => setAddAmountStr(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] text-xs text-[#202938] dark:text-[#F8FAFC] tabular-nums"
                    />
                    <select
                      value={addUnit}
                      onChange={(e) => setAddUnit(e.target.value as 'g' | 'ml')}
                      className="min-h-[40px] px-2 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] text-xs font-semibold text-[#202938] dark:text-[#F8FAFC]"
                    >
                      <option value="g">g</option>
                      <option value="ml">ml</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleAddMissedComponent}
                      disabled={!addNameQuery.trim()}
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {isEn ? 'Add' : 'Tambah'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="min-h-[40px] px-2.5 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] text-xs text-[#687386] cursor-pointer"
                    >
                      {isEn ? 'Close' : 'Tutup'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Explicit User Confirmation Footer */}
          <div className="pt-3 border-t border-[#C8D3E2] dark:border-[#243B61] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRetakePhoto}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#152340] border border-[#C8D3E2] dark:border-[#2B436B] text-xs font-semibold text-[#202938] dark:text-[#E2EAF6] hover:bg-slate-50 dark:hover:bg-[#1B2D52] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEn ? 'Retake Photo' : 'Foto Ulang'}</span>
              </button>

              <button
                type="button"
                onClick={handleCancelAll}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2B436B] text-xs font-semibold text-[#687386] dark:text-[#8FA2BE] hover:text-[#202938] dark:hover:text-white flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isEn ? 'Cancel' : 'Batalkan'}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={session.components.length === 0 || isConfirming}
              onClick={handleConfirmAndSave}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isConfirming ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>
                {isEn
                  ? `Confirm & Save ${session.components.length} Item(s)`
                  : `Konfirmasi & Simpan ke Meal Tracker (${session.components.length})`}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

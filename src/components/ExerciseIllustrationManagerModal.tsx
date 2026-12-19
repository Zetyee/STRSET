import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { ExerciseCapabilityDefinition } from '../data/capabilitiesRegistry';
import {
  ExerciseIllustrationUploadStage,
  formatIllustrationFileSize,
} from '../services/exerciseIllustrationService';

export interface IllustrationPreviewModalProps {
  isOpen: boolean;
  exercise: ExerciseCapabilityDefinition | null;
  file: File | null;
  originalFileSizeBytes?: number;
  optimizedFileSizeBytes?: number;
  isPreparing?: boolean;
  wasCompressed?: boolean;
  isReplacing: boolean;
  isUploading: boolean;
  uploadProgress: number;
  uploadStage?: ExerciseIllustrationUploadStage;
  errorMessage: string | null;
  onPickDifferentFile: () => void;
  onConfirmSave: () => void;
  onCancel: () => void;
  language?: 'id' | 'en';
}

export const IllustrationPreviewModal: React.FC<IllustrationPreviewModalProps> = ({
  isOpen,
  exercise,
  file,
  originalFileSizeBytes,
  optimizedFileSizeBytes,
  isPreparing = false,
  wasCompressed = false,
  isReplacing,
  isUploading,
  uploadProgress,
  uploadStage = 'idle',
  errorMessage,
  onPickDifferentFile,
  onConfirmSave,
  onCancel,
  language = 'id',
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const isEn = language === 'en';

  useEffect(() => {
    if (!isOpen || !file) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, file]);

  if (!isOpen || !exercise || !file) return null;

  const extBadge = (file.name.split('.').pop() || 'IMG').toUpperCase();
  const displayBytes =
    typeof optimizedFileSizeBytes === 'number' && optimizedFileSizeBytes > 0
      ? optimizedFileSizeBytes
      : file.size;
  const origBytes =
    typeof originalFileSizeBytes === 'number' && originalFileSizeBytes > 0
      ? originalFileSizeBytes
      : file.size;
  const showCompressedDiff = wasCompressed && origBytes > displayBytes;

  const boundedProgress = Math.max(0, Math.min(100, Math.round(uploadProgress)));
  const stageLabel =
    uploadStage === 'optimizing'
      ? isEn
        ? 'Optimizing image quality & size...'
        : 'Mengoptimalkan ukuran gambar...'
      : uploadStage === 'saving_metadata'
      ? isEn
        ? 'Saving illustration record...'
        : 'Menyimpan data ilustrasi...'
      : isEn
      ? 'Uploading to Firebase Storage...'
      : 'Mengunggah ke Firebase Storage...';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="illustration-preview-title"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl p-5 sm:p-6 shadow-xl dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_48px_-12px_rgba(2,6,23,0.85)] space-y-4 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="illustration-preview-title"
                className="text-sm sm:text-base font-bold text-[#202938] dark:text-[#F8FAFC] leading-snug"
              >
                {isReplacing
                  ? isEn
                    ? 'Replace Exercise Illustration'
                    : 'Ganti Ilustrasi Gerakan'
                  : isEn
                  ? 'Preview Exercise Illustration'
                  : 'Preview Ilustrasi Gerakan'}
              </h3>
              <p className="text-xs text-[#687386] dark:text-[#B0C0D8] truncate mt-0.5">
                {exercise.name} · {exercise.equipmentLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isUploading}
            className="p-1.5 rounded-lg text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#152340] disabled:opacity-40 transition cursor-pointer"
            aria-label={isEn ? 'Close preview' : 'Tutup preview'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Uncropped Preview Box */}
        <div className="rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] bg-white p-3 flex items-center justify-center min-h-[180px] max-h-72 overflow-hidden">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={`Preview ${exercise.name}`}
              className="w-full h-auto max-h-64 object-contain mx-auto block select-none"
            />
          ) : (
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isEn ? 'Loading preview...' : 'Memuat preview...'}</span>
            </div>
          )}
        </div>

        {/* File Info & Switch Trigger */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1426] border border-[#C8D3E2] dark:border-[#243B61] text-xs">
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <span className="px-1.5 py-0.5 rounded bg-[#EAF1FB] dark:bg-[#163063] text-[#2563EB] dark:text-[#60A5FA] font-bold text-xs shrink-0">
              {extBadge}
            </span>
            <span className="text-[#202938] dark:text-[#F8FAFC] font-medium truncate max-w-[150px] sm:max-w-[180px]">
              {file.name}
            </span>
            {isPreparing ? (
              <span className="text-[#2563EB] dark:text-[#60A5FA] shrink-0 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{isEn ? 'Optimizing...' : 'Mengoptimalkan...'}</span>
              </span>
            ) : showCompressedDiff ? (
              <span
                data-testid="illustration-file-size"
                className="text-emerald-700 dark:text-emerald-400 font-semibold shrink-0 tabular-nums"
              >
                ({formatIllustrationFileSize(origBytes)} → {formatIllustrationFileSize(displayBytes)})
              </span>
            ) : (
              <span
                data-testid="illustration-file-size"
                className="text-[#64748B] dark:text-[#8FA2BE] shrink-0 tabular-nums"
              >
                ({formatIllustrationFileSize(displayBytes)})
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onPickDifferentFile}
            disabled={isUploading || isPreparing}
            className="text-[#2563EB] dark:text-[#60A5FA] font-semibold hover:underline shrink-0 disabled:opacity-40 cursor-pointer flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{isEn ? 'Change' : 'Pilih Lain'}</span>
          </button>
        </div>

        {/* Genuine Real-Time Upload Progress Indicator */}
        {isUploading && (
          <div className="space-y-1.5" data-testid="illustration-upload-progress">
            <div className="flex items-center justify-between text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{stageLabel}</span>
              </span>
              <span className="tabular-nums">{boundedProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#E4E8EF] dark:bg-[#1E2F50] overflow-hidden">
              <div
                className="h-full bg-[#2563EB] dark:bg-[#3B82F6] transition-all duration-150"
                style={{ width: `${boundedProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && !isUploading && (
          <div
            data-testid="illustration-upload-error"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* Scope Clarification */}
        <p className="text-xs text-[#64748B] dark:text-[#8FA2BE] leading-relaxed">
          {isEn
            ? 'This illustration will automatically appear in Profile & Capabilities, Workout Menu, and Progressive Overload for this exact exercise.'
            : 'Gambar akan otomatis tampil pada Profil & Kemampuan, Menu Latihan, dan Progressive Overload khusus untuk gerakan ini.'}
        </p>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={isUploading}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] dark:bg-[#152340] text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] disabled:opacity-40 transition cursor-pointer"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            onClick={onConfirmSave}
            disabled={isUploading || isPreparing}
            data-testid="illustration-save-button"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-gradient-to-r dark:from-[#2563EB] dark:to-[#1D4ED8] text-white text-xs font-bold transition shadow-xs disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{isEn ? 'Uploading...' : 'Mengunggah...'}</span>
              </>
            ) : errorMessage ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isEn ? 'Try Again' : 'Coba Lagi'}</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{isEn ? 'Save' : 'Simpan'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface IllustrationDeleteConfirmModalProps {
  isOpen: boolean;
  exercise: ExerciseCapabilityDefinition | null;
  isDeleting: boolean;
  errorMessage: string | null;
  onConfirmDelete: () => void;
  onCancel: () => void;
  language?: 'id' | 'en';
}

export const IllustrationDeleteConfirmModal: React.FC<IllustrationDeleteConfirmModalProps> = ({
  isOpen,
  exercise,
  isDeleting,
  errorMessage,
  onConfirmDelete,
  onCancel,
  language = 'id',
}) => {
  const isEn = language === 'en';
  if (!isOpen || !exercise) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="illustration-delete-title"
    >
      <div className="relative w-full max-w-sm bg-white dark:bg-[#111D35] border border-[#C8D3E2] dark:border-[#2B436B] rounded-2xl p-6 shadow-xl dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_20px_48px_-12px_rgba(2,6,23,0.85)] space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3
              id="illustration-delete-title"
              className="text-sm font-bold text-[#202938] dark:text-[#F8FAFC]"
            >
              {isEn ? 'Delete Exercise Illustration?' : 'Hapus Ilustrasi Gerakan?'}
            </h3>
            <p className="text-xs text-[#687386] dark:text-[#B0C0D8] truncate">
              {exercise.name}
            </p>
          </div>
        </div>

        <p className="text-xs text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
          {isEn ? (
            <>
              The illustration for <strong>{exercise.name}</strong> will be removed and replaced with the upload placeholder. Your capability records and workout history will remain safe.
            </>
          ) : (
            <>
              Ilustrasi untuk <strong>{exercise.name}</strong> akan dihapus dan dikembalikan ke placeholder unggah gambar. Data kemampuan maupun riwayat latihan Anda tidak akan berubah.
            </>
          )}
        </p>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#C8D3E2] dark:border-[#2E4873] dark:bg-[#152340] text-xs font-semibold text-[#687386] dark:text-[#B0C0D8] hover:bg-[#F5F7FA] dark:hover:bg-[#1B2D52] disabled:opacity-40 transition cursor-pointer"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            onClick={onConfirmDelete}
            disabled={isDeleting}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{isEn ? 'Deleting...' : 'Menghapus...'}</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Delete Image' : 'Hapus Gambar'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

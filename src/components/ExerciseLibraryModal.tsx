import React, { useState, useMemo } from 'react';
import {
  ALL_CAPABILITY_EXERCISES,
  ExerciseCapabilityDefinition,
} from '../data/capabilitiesRegistry';
import { getExerciseVisual, ExerciseVisualItem } from '../data/exerciseVisualRegistry';
import { ExerciseIllustration } from './ExerciseIllustration';
import { useLanguage } from '../i18n/LanguageContext';
import { X, Search, Sparkles } from 'lucide-react';

interface ExerciseLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  genderPreference?: 'male' | 'female' | 'neutral' | 'other';
}

interface OfficialLibraryItem {
  id: string;
  definition: ExerciseCapabilityDefinition;
  visual: ExerciseVisualItem;
}

export const ExerciseLibraryModal: React.FC<ExerciseLibraryModalProps> = ({
  isOpen,
  onClose,
  genderPreference = 'male',
}) => {
  const { t, language } = useLanguage();
  const isEn = language === 'en';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<string>('all');
  const [activeItemKey, setActiveItemKey] = useState<string>(
    ALL_CAPABILITY_EXERCISES[0]?.id || 'push_up'
  );
  const [charGender, setCharGender] = useState<'male' | 'female' | 'neutral'>(
    genderPreference === 'female' ? 'female' : 'male'
  );

  // Single Source of Truth: Strictly the 65 official capability exercises
  const itemsList: OfficialLibraryItem[] = useMemo(() => {
    return ALL_CAPABILITY_EXERCISES.map((def) => ({
      id: def.id,
      definition: def,
      visual: getExerciseVisual({
        id: def.id,
        capabilityExerciseId: def.id,
        name: def.name,
        equipment: def.equipmentLabel,
      }),
    }));
  }, []);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return itemsList.filter(({ definition }) => {
      const matchSearch =
        !query ||
        definition.name.toLowerCase().includes(query) ||
        definition.targetMuscleGroup.toLowerCase().includes(query) ||
        definition.equipmentLabel.toLowerCase().includes(query);

      const matchMuscle =
        selectedMuscle === 'all' || definition.subcategory === selectedMuscle;

      const matchEquipment =
        selectedEquipment === 'all' ||
        (selectedEquipment === 'bodyweight' &&
          definition.category === 'bodyweight' &&
          !definition.requiresEquipment?.length) ||
        (selectedEquipment === 'dumbbell' &&
          (definition.equipmentType === 'dumbbell' ||
            definition.requiresEquipment?.includes('dumbbells'))) ||
        (selectedEquipment === 'resistance_bands' &&
          definition.requiresEquipment?.includes('resistance_bands')) ||
        (selectedEquipment === 'pull_up_bar' &&
          definition.requiresEquipment?.includes('pull_up_bar')) ||
        (selectedEquipment === 'barbell' &&
          (definition.equipmentType === 'barbell' ||
            definition.requiresEquipment?.includes('barbell'))) ||
        (selectedEquipment === 'machine' &&
          (definition.equipmentType === 'machine' ||
            definition.equipmentType === 'assisted_machine' ||
            definition.requiresEquipment?.includes('gym_machine'))) ||
        (selectedEquipment === 'cable' && definition.equipmentType === 'cable');

      return matchSearch && matchMuscle && matchEquipment;
    });
  }, [itemsList, searchQuery, selectedMuscle, selectedEquipment]);

  const activeItem = useMemo(() => {
    return (
      filteredItems.find((item) => item.id === activeItemKey) ||
      filteredItems[0] ||
      null
    );
  }, [filteredItems, activeItemKey]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#111D35] border border-[#E4E8EF] dark:border-[#223457] rounded-2xl shadow-2xl dark:shadow-[0_24px_50px_-12px_rgba(2,6,23,0.9)] p-5 sm:p-7 max-h-[92vh] flex flex-col text-[#202938] dark:text-[#F8FAFC] transition-colors">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-[#687386] dark:text-[#B0C0D8] hover:text-[#202938] dark:hover:text-[#F8FAFC] rounded-lg hover:bg-[#F5F7FA] dark:hover:bg-[#152340] transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="mb-4 pr-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] mb-1">
            <Sparkles className="w-4 h-4" />
            <span>{t('library.badge', 'StartSehat Movement Guide & Visual Library')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-athletic-heading tracking-wide text-[#202938] dark:text-[#F8FAFC]">
            {t('library.title', 'StartSehat Exercise Library & Movement Guide')}
          </h2>
          <p className="text-xs text-[#687386] dark:text-[#B0C0D8] mt-0.5">
            {isEn
              ? `Comprehensive biomechanics and technique guides across all ${itemsList.length} official StartSehat movements.`
              : `Panduan teknik dan biomekanika lengkap untuk seluruh ${itemsList.length} gerakan resmi StartSehat.`}
          </p>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="grid sm:grid-cols-3 gap-2.5 mb-4 text-xs">
          {/* Search bar */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-[#687386] dark:text-[#8FA2BE]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('library.searchPlaceholder', 'Search movement (e.g., squat, push-up, curl)...')}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
            />
          </div>

          {/* Muscle Focus Filter */}
          <select
            value={selectedMuscle}
            onChange={(e) => setSelectedMuscle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
          >
            <option value="all">{t('library.allMuscles', 'All Muscle Groups')}</option>
            <option value="chest">{t('assessment.cat.chest', 'Chest')}</option>
            <option value="back">{t('assessment.cat.back', 'Back')}</option>
            <option value="shoulders">{t('assessment.cat.shoulders', 'Shoulders')}</option>
            <option value="biceps">{isEn ? 'Biceps' : 'Bisep'}</option>
            <option value="triceps">{isEn ? 'Triceps' : 'Trisep'}</option>
            <option value="legs">{t('assessment.cat.legs', 'Legs & Glutes')}</option>
            <option value="core">{t('assessment.core', 'Core & Abs')}</option>
            <option value="full_body">{isEn ? 'Full Body' : 'Seluruh Tubuh'}</option>
          </select>

          {/* Equipment Filter */}
          <select
            value={selectedEquipment}
            onChange={(e) => setSelectedEquipment(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#F5F7FA] dark:bg-[#081020] border border-[#E4E8EF] dark:border-[#223457] text-xs text-[#202938] dark:text-[#F8FAFC] focus:outline-hidden focus:border-[#315B96] dark:focus:border-[#3B82F6]"
          >
            <option value="all">{t('library.allEquipment', 'All Equipment')}</option>
            <option value="bodyweight">{t('equipment.bodyweight', 'No Equipment (Bodyweight)')}</option>
            <option value="dumbbell">{t('equipment.dumbbells', 'Dumbbells')}</option>
            <option value="barbell">{isEn ? 'Barbell' : 'Barbell'}</option>
            <option value="machine">{isEn ? 'Gym Machine' : 'Mesin Gym'}</option>
            <option value="cable">{isEn ? 'Cable Pulley' : 'Kabel Pulley'}</option>
            <option value="resistance_bands">{t('equipment.resistance_bands', 'Resistance Band')}</option>
            <option value="pull_up_bar">{t('equipment.pull_up_bar', 'Pull-up Bar')}</option>
          </select>
        </div>

        {/* Content Layout: Left Master List & Right Active Detail Demonstration */}
        <div className="flex-1 overflow-y-auto grid md:grid-cols-5 gap-4 pr-1">
          {/* Left Column (2 Cols): Exercise Selection List */}
          <div className="md:col-span-2 space-y-2 overflow-y-auto max-h-[520px] pr-1">
            <span className="text-xs font-medium text-[#687386] dark:text-[#8FA2BE] block tabular-nums">
              {t('library.showingCount', 'Showing {count} Verified Movements:', { count: filteredItems.length })}
            </span>

            {filteredItems.length === 0 ? (
              <div className="p-6 text-center bg-[#F5F7FA] dark:bg-[#0B1426] rounded-xl border border-[#E4E8EF] dark:border-[#1E2F50] text-xs text-[#687386] dark:text-[#8FA2BE]">
                {isEn ? 'Movement not available.' : 'Gerakan belum tersedia.'}
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveItemKey(item.id)}
                    className={`w-full p-3 rounded-xl text-left border transition flex flex-col gap-1 cursor-pointer ${
                      isSelected
                        ? 'bg-[#EAF1FB] dark:bg-gradient-to-br dark:from-[#163063] dark:to-[#11244A] border-[#315B96] dark:border-[#3B82F6] text-[#202938] dark:text-[#F8FAFC] shadow-xs'
                        : 'bg-white dark:bg-[#152340] border-[#E4E8EF] dark:border-[#223457] text-[#202938] dark:text-[#F8FAFC] hover:border-[#315B96]/40 dark:hover:bg-[#1B2D52]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs leading-snug line-clamp-1">
                        {item.definition.name}
                      </span>
                      <span className="text-xs text-[#315B96] dark:text-[#60A5FA] shrink-0 font-medium capitalize">
                        {item.definition.equipmentType.replace(/_/g, ' ')}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="text-xs text-[#687386] dark:text-[#B0C0D8] block">
                        {t('library.targetMuscle', 'Target')}: {item.definition.targetMuscleGroup}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column (3 Cols): Active Detail Demonstration */}
          <div className="md:col-span-3 space-y-4">
            {activeItem ? (
              <>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded font-semibold bg-[#EAF1FB] dark:bg-[#163063] text-[#315B96] dark:text-[#60A5FA] border border-[#E4E8EF] dark:border-[#3B82F6]/35">
                      {t('workout.toolLabel', 'Equipment: {tool}', { tool: activeItem.definition.equipmentLabel })}
                    </span>
                    <span className="text-[#687386] dark:text-[#8FA2BE]">
                      {t('workout.targetMuscleLabel', 'Target: {muscle}', { muscle: activeItem.definition.targetMuscleGroup })}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold font-athletic-heading tracking-wide text-[#202938] dark:text-[#F8FAFC]">
                    {activeItem.definition.name}
                  </h3>
                </div>

                {/* Demonstration Player */}
                <ExerciseIllustration
                  exercise={{
                    id: activeItem.id,
                    canonicalId: activeItem.id,
                    capabilityExerciseId: activeItem.id,
                    name: activeItem.definition.name,
                    equipment: activeItem.definition.equipmentLabel,
                    targetMuscle: activeItem.definition.targetMuscleGroup,
                  }}
                  genderPreference={charGender}
                  onGenderChange={(g) => setCharGender(g)}
                  mode="interactive"
                />

                {/* Side-by-side Dual Phase Comparison Container */}
                <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] overflow-hidden text-xs">
                  <div className="px-3.5 py-2.5 border-b border-[#E4E8EF] dark:border-[#1E2F50]">
                    <span className="font-semibold text-[#202938] dark:text-[#F8FAFC] block">
                      {t('library.comparisonTitle', 'Two-Phase Movement Form Comparison:')}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E8EF] dark:divide-[#1E2F50]">
                    <div className="p-3.5 space-y-1">
                      <span className="font-semibold text-[#315B96] dark:text-[#60A5FA] block">
                        {t('library.phase1Title', 'Phase 1: Starting Position')}
                      </span>
                      <p className="text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {activeItem.visual.step1.bodyStance}
                      </p>
                    </div>

                    <div className="p-3.5 space-y-1">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 block">
                        {t('library.phase2Title', 'Phase 2: Execution / Peak Movement')}
                      </span>
                      <p className="text-[#687386] dark:text-[#B0C0D8] leading-relaxed">
                        {activeItem.visual.step2.bodyStance}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-8 text-center rounded-xl bg-[#F5F7FA] dark:bg-[#0B1426] border border-[#E4E8EF] dark:border-[#1E2F50] text-xs text-[#687386] dark:text-[#8FA2BE]">
                {isEn ? 'Movement not available.' : 'Gerakan belum tersedia.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useMemo, useEffect } from 'react';
import { ExercisePerformanceLog } from '../types';
import {
  buildProgressChartPoints,
  ChartTimeRange,
  ProgressChartMetric,
  ProgressChartPoint,
} from '../services/capabilitySyncService';
import { CapabilityMeasurementMode } from '../data/capabilitiesRegistry';
import {
  TrendingUp,
  Calendar,
  Activity,
  Scale,
  Layers,
  Info,
  Dumbbell,
} from 'lucide-react';

interface ProgressiveOverloadChartProps {
  logs: ExercisePerformanceLog[];
  exerciseName: string;
  isTimeBased?: boolean;
  isBodyweightOnly?: boolean;
  measurementMode?: CapabilityMeasurementMode;
  isEn?: boolean;
}

export const ProgressiveOverloadChart: React.FC<ProgressiveOverloadChartProps> = ({
  logs,
  exerciseName,
  isTimeBased = false,
  isBodyweightOnly = false,
  measurementMode,
  isEn = false,
}) => {
  const effectiveMode: CapabilityMeasurementMode =
    measurementMode || (isTimeBased ? 'duration' : isBodyweightOnly ? 'reps' : 'load_reps');

  const hasAnyPositiveWeight = useMemo(
    () => logs.some((l) => typeof l.weightKg === 'number' && l.weightKg > 0),
    [logs]
  );

  const supportsWeightMetric =
    effectiveMode === 'load_reps' ||
    effectiveMode === 'assisted_load_reps' ||
    (effectiveMode === 'bodyweight_optional_load' && hasAnyPositiveWeight);

  const [metric, setMetric] = useState<ProgressChartMetric>(() =>
    supportsWeightMetric ? 'weight' : 'reps'
  );
  const [range, setRange] = useState<ChartTimeRange>('all');
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  // When switching exercises, keep metric aligned with the exercise's measurement capabilities
  useEffect(() => {
    setMetric((prev) => {
      if (!supportsWeightMetric && prev === 'weight') {
        return 'reps';
      }
      if (supportsWeightMetric && prev === 'weight') {
        return 'weight';
      }
      return prev;
    });
  }, [exerciseName, supportsWeightMetric]);

  const points = useMemo(
    () =>
      buildProgressChartPoints(logs, metric, range, {
        isTimeBased: isTimeBased || effectiveMode === 'duration',
        measurementMode: effectiveMode,
        language: isEn ? 'en' : 'id',
      }),
    [logs, metric, range, isTimeBased, effectiveMode, isEn]
  );

  // Keep selectedPointId synced to valid points (default to latest point when logs change)
  useEffect(() => {
    if (points.length === 0) {
      setSelectedPointId(null);
      return;
    }
    if (!selectedPointId || !points.some((p) => p.id === selectedPointId)) {
      setSelectedPointId(points[points.length - 1].id);
    }
  }, [points, selectedPointId]);

  const activePoint: ProgressChartPoint | null = useMemo(() => {
    if (points.length === 0) return null;
    return points.find((p) => p.id === selectedPointId) || points[points.length - 1];
  }, [points, selectedPointId]);

  const rangeOptions: Array<{ value: ChartTimeRange; label: string }> = [
    { value: '7d', label: isEn ? '7 Days' : '7 Hari' },
    { value: '30d', label: isEn ? '30 Days' : '30 Hari' },
    { value: '3m', label: isEn ? '3 Months' : '3 Bulan' },
    { value: '6m', label: isEn ? '6 Months' : '6 Bulan' },
    { value: 'all', label: isEn ? 'All' : 'Semua' },
  ];

  const volumeTabLabel =
    effectiveMode === 'duration'
      ? isEn
        ? 'Total Sec'
        : 'Total Durasi'
      : effectiveMode === 'reps' || (effectiveMode === 'bodyweight_optional_load' && !hasAnyPositiveWeight)
      ? isEn
        ? 'Total Reps'
        : 'Total Reps'
      : isEn
      ? 'Volume (kg)'
      : 'Volume (kg)';

  const metricOptions: Array<{
    value: ProgressChartMetric;
    label: string;
    icon: React.ReactNode;
  }> = [
    ...(supportsWeightMetric
      ? [
          {
            value: 'weight' as ProgressChartMetric,
            label:
              effectiveMode === 'assisted_load_reps'
                ? isEn
                  ? 'Assist (kg)'
                  : 'Bantuan (kg)'
                : isEn
                ? 'Load (kg)'
                : 'Beban (kg)',
            icon: <Scale className="w-3.5 h-3.5" />,
          },
        ]
      : []),
    {
      value: 'reps',
      label:
        effectiveMode === 'duration'
          ? isEn
            ? 'Duration (s)'
            : 'Durasi (dtk)'
          : isEn
          ? 'Reps'
          : 'Repetisi',
      icon: <Activity className="w-3.5 h-3.5" />,
    },
    {
      value: 'volume',
      label: volumeTabLabel,
      icon: <Layers className="w-3.5 h-3.5" />,
    },
  ];

  // SVG viewport geometry
  const width = 640;
  const height = 220;
  const padLeft = 48;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const { yMin, yMax, yTicks, coords } = useMemo(() => {
    if (points.length === 0) {
      return { yMin: 0, yMax: 10, yTicks: [0, 5, 10], coords: [] as Array<{ x: number; y: number; point: ProgressChartPoint }> };
    }
    const vals = points.map((p) => p.value);
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);

    let minVal = rawMin;
    let maxVal = rawMax;
    if (rawMin === rawMax) {
      const pad = rawMax === 0 ? 5 : Math.max(2, Math.ceil(rawMax * 0.2));
      minVal = Math.max(0, rawMin - pad);
      maxVal = rawMax + pad;
    } else {
      const span = rawMax - rawMin;
      minVal = Math.max(0, Math.floor(rawMin - span * 0.15));
      maxVal = Math.ceil(rawMax + span * 0.15);
    }
    if (maxVal <= minVal) maxVal = minVal + 1;

    const ticks = [
      minVal,
      Math.round((minVal + maxVal) / 2),
      maxVal,
    ];

    const computedCoords = points.map((p, idx) => {
      const x =
        points.length === 1
          ? padLeft + innerW / 2
          : padLeft + (idx / (points.length - 1)) * innerW;
      const ratio = (p.value - minVal) / (maxVal - minVal);
      const y = padTop + innerH - ratio * innerH;
      return { x, y, point: p };
    });

    return { yMin: minVal, yMax: maxVal, yTicks: ticks, coords: computedCoords };
  }, [points, innerW, innerH]);

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length >= 2
      ? `M ${coords[0].x.toFixed(1)},${(padTop + innerH).toFixed(1)} ` +
        coords.map((c) => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ') +
        ` L ${coords[coords.length - 1].x.toFixed(1)},${(padTop + innerH).toFixed(1)} Z`
      : '';

  // Determine how many X labels to show so mobile/desktop never overlaps
  const maxXLabels = 6;
  const labelStep = Math.max(1, Math.ceil(coords.length / maxXLabels));

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-[#2B436B] bg-white dark:bg-[#111D35] space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 dark:bg-[#F5C451]/15 border border-amber-500/30 dark:border-[#F5C451]/35 text-amber-500 dark:text-[#F5C451] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-[#F8FAFC]">
                {isEn ? 'Progress Curve by Date' : 'Grafik Kurva Progres Berdasarkan Tanggal'}
              </h3>
              <p className="text-xs text-slate-400 dark:text-[#B0C0D8] tabular-nums">
                {points.length > 0
                  ? isEn
                    ? `${points.length} actual session(s) plotted`
                    : `${points.length} sesi aktual ditampilkan`
                  : isEn
                  ? 'Based on real recorded sessions'
                  : 'Berdasarkan catatan sesi aktual tersimpan'}
              </p>
            </div>
          </div>

          {/* Metric Selector */}
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B1426] dark:border dark:border-[#2B436B] p-1">
            {metricOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setMetric(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  metric === opt.value
                    ? 'bg-white dark:bg-[#152340] text-amber-600 dark:text-[#F5C451] shadow-xs'
                    : 'text-slate-500 dark:text-[#B0C0D8] hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Time Range Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-slate-400 dark:text-[#8FA2BE] flex items-center gap-1 mr-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>{isEn ? 'Range:' : 'Rentang:'}</span>
            </span>
            {rangeOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRange(opt.value)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  range === opt.value
                    ? 'bg-amber-500/15 dark:bg-[#F5C451]/15 text-amber-700 dark:text-[#F5C451]'
                    : 'bg-slate-50 dark:bg-[#152340] text-slate-500 dark:text-[#B0C0D8] hover:bg-slate-100 dark:hover:bg-[#1B2D52]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty State or SVG Chart */}
      {points.length === 0 ? (
        <div className="py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-[#2E4873] bg-slate-50/70 dark:bg-[#0B1426] text-center space-y-2">
          <Dumbbell className="w-6 h-6 text-slate-400 dark:text-[#8FA2BE] mx-auto" />
          <p className="text-xs font-bold text-slate-700 dark:text-[#E2EAF6]">
            {isEn
              ? 'No workout data found in this time range'
              : 'Belum ada data latihan pada rentang waktu ini'}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#B0C0D8] max-w-md mx-auto">
            {logs.length > 0 && range !== 'all'
              ? isEn
                ? 'There are older sessions outside this date window. Switch filter to "All" or log a new workout set.'
                : 'Terdapat catatan sesi pada tanggal yang lebih lama. Ubah filter ke "Semua" atau catat sesi baru.'
              : isEn
              ? 'Record at least one workout set to visualize your progress curve.'
              : 'Catat minimal satu set latihan untuk memvisualisasikan kurva progres Anda.'}
          </p>
          {logs.length > 0 && range !== 'all' && (
            <button
              type="button"
              onClick={() => setRange('all')}
              className="mt-1 px-3 py-1.5 rounded-lg bg-amber-500/15 dark:bg-[#F5C451]/15 border border-amber-500/30 dark:border-[#F5C451]/35 text-amber-700 dark:text-[#F5C451] text-xs font-bold hover:bg-amber-500/25 transition cursor-pointer"
            >
              {isEn ? 'Show All History' : 'Tampilkan Semua Riwayat'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {points.length === 1 && (
            <div className="px-3 py-2 rounded-xl bg-blue-50/80 dark:bg-[#163063]/70 border border-blue-200 dark:border-[#3B82F6]/35 text-xs text-blue-700 dark:text-[#93C5FD] flex items-center gap-2">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isEn
                  ? '1 real session recorded. Your trend line will connect automatically after you log a 2nd session.'
                  : '1 sesi aktual tercatat. Garis kurva tren akan terhubung otomatis setelah sesi ke-2 dicatat.'}
              </span>
            </div>
          )}

          {/* Responsive SVG Chart */}
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full min-w-[340px] h-auto select-none overflow-visible"
              role="img"
              aria-label={isEn ? 'Progressive Overload Curve Chart' : 'Grafik Kurva Progressive Overload'}
            >
              <defs>
                <linearGradient id="poCurveFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y-Axis Labels */}
              {yTicks.map((tickVal, idx) => {
                const ratio = (tickVal - yMin) / (yMax - yMin);
                const y = padTop + innerH - ratio * innerH;
                return (
                  <g key={`ytick-${idx}`}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-[#223457]"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-[#8FA2BE] text-xs font-mono tabular-nums"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {/* Y-Axis Unit Header */}
              <text
                x={padLeft - 8}
                y={padTop - 8}
                textAnchor="end"
                className="fill-slate-400 dark:fill-[#8FA2BE] text-xs font-semibold uppercase"
              >
                {points[0]?.unitLabel || (metric === 'reps' ? (effectiveMode === 'duration' ? 'dtk' : 'reps') : 'kg')}
              </text>

              {/* Area Under Curve */}
              {coords.length >= 2 && <path d={areaPath} fill="url(#poCurveFill)" />}

              {/* Progress Line */}
              {coords.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />
              )}

              {/* Data Points & X-Axis Labels */}
              {coords.map(({ x, y, point }, idx) => {
                const isSelected = activePoint?.id === point.id;
                const showLabel =
                  coords.length <= maxXLabels ||
                  idx === 0 ||
                  idx === coords.length - 1 ||
                  idx % labelStep === 0;

                return (
                  <g key={point.id}>
                    {showLabel && (
                      <text
                        x={x}
                        y={height - 10}
                        textAnchor="middle"
                        className="fill-slate-400 dark:fill-[#8FA2BE] text-xs font-medium tabular-nums"
                      >
                        {point.xShortLabel}
                      </text>
                    )}

                    {/* Larger invisible hit target for easy touch/click */}
                    <circle
                      cx={x}
                      cy={y}
                      r={14}
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() => setSelectedPointId(point.id)}
                      onMouseEnter={() => setSelectedPointId(point.id)}
                    />

                    {/* Outer highlight ring when selected */}
                    {isSelected && (
                      <circle
                        cx={x}
                        cy={y}
                        r={8}
                        fill="#F59E0B"
                        fillOpacity="0.22"
                        className="pointer-events-none"
                      />
                    )}

                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 5 : 3.75}
                      fill={isSelected ? '#F59E0B' : '#FFFFFF'}
                      stroke="#F59E0B"
                      strokeWidth="2.25"
                      className="pointer-events-none transition-all"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive Selected Point Detail Card */}
          {activePoint && (
            <div className="p-3 sm:p-3.5 rounded-xl bg-amber-50/70 dark:bg-gradient-to-r dark:from-[#141E34] dark:via-[#18223A] dark:to-[#1F2438] border border-amber-200 dark:border-[#F5C451]/35 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-amber-800 dark:text-[#F5C451]">
                    {activePoint.fullDateLabel}
                  </span>
                  <span className="text-xs text-slate-600 dark:text-[#E2EAF6] font-medium truncate max-w-[220px]">
                    · {activePoint.log.movementVariation || activePoint.log.exerciseName || exerciseName}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-[#B0C0D8] flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
                  {supportsWeightMetric && (
                    <span>
                      {effectiveMode === 'assisted_load_reps'
                        ? isEn
                          ? 'Assist:'
                          : 'Bantuan:'
                        : isEn
                        ? 'Load:'
                        : 'Beban:'}{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {activePoint.log.weightKg ? `${activePoint.log.weightKg} kg` : 'Bodyweight'}
                      </strong>
                    </span>
                  )}
                  <span>
                    {effectiveMode === 'duration'
                      ? isEn
                        ? 'Sets × Duration:'
                        : 'Set × Durasi:'
                      : isEn
                      ? 'Sets × Reps:'
                      : 'Set × Reps:'}{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {activePoint.log.setsCompleted} ×{' '}
                      {effectiveMode === 'duration'
                        ? activePoint.log.durationSeconds ?? activePoint.log.repsCompleted
                        : activePoint.log.repsCompleted}
                      {effectiveMode === 'duration' ? (isEn ? 's' : ' dtk') : ''}
                    </strong>
                  </span>
                  <span>
                    {volumeTabLabel}:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {effectiveMode === 'duration' ||
                      effectiveMode === 'reps' ||
                      (effectiveMode === 'bodyweight_optional_load' && !(activePoint.log.weightKg || 0))
                        ? `${activePoint.totalRepsOrSeconds} ${
                            effectiveMode === 'duration' ? (isEn ? 'sec' : 'dtk') : 'reps'
                          }`
                        : `${activePoint.volumeLoad} kg`}
                    </strong>
                  </span>
                  {activePoint.est1RM !== null && (
                    <span>
                      Est. 1RM:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {activePoint.est1RM} kg
                      </strong>
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400 block">
                  {metric === 'weight'
                    ? effectiveMode === 'assisted_load_reps'
                      ? isEn
                        ? 'Counterweight'
                        : 'Bantuan Mesin'
                      : isEn
                      ? 'Plotted Load'
                      : 'Nilai Beban'
                    : metric === 'reps'
                    ? effectiveMode === 'duration'
                      ? isEn
                        ? 'Duration'
                        : 'Durasi'
                      : isEn
                      ? 'Repetitions'
                      : 'Repetisi'
                    : volumeTabLabel}
                </span>
                <span className="text-base font-black text-slate-900 dark:text-white">
                  {activePoint.value} {activePoint.unitLabel}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

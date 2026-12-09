import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { ColorBlindMode, ComputedFinancialRow } from '../types/finance';
import {
  COLORBLIND_PATTERN_LABELS,
  formatMaskedMoney,
  formatPercent,
} from '../utils/formatters';

interface PieChartCardProps {
  title: string;
  subtitle: string;
  items: ComputedFinancialRow[];
  total: number;
  emptyMessage: string;
  colorBlindMode?: ColorBlindMode;
  hideFinancialValues?: boolean;
  reduceMotion?: boolean;
}

interface Slice3DGeometry {
  item: ComputedFinancialRow;
  patternIndex: number;
  topPath: string;
  frontWallPath: string | null;
  radialWallStartPath: string;
  radialWallEndPath: string;
  labelX: number;
  labelY: number;
  midAngleRad: number;
  isFullCircle: boolean;
  darkWallColor: string;
  sideWallStartColor: string;
  sideWallEndColor: string;
}

const CX = 150;
const CY = 104;
const RX = 112;
const RY = 64;
const DEPTH = 26;
const PATTERN_COUNT = 6;

function shadeHexColor(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = Number.parseInt(clean, 16);
  const r = Math.min(
    255,
    Math.max(0, Math.round(((num >> 16) & 0xff) * (1 + amount)))
  );
  const g = Math.min(
    255,
    Math.max(0, Math.round(((num >> 8) & 0xff) * (1 + amount)))
  );
  const b = Math.min(
    255,
    Math.max(0, Math.round((num & 0xff) * (1 + amount)))
  );
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function ellipsePoint(angle: number, rx = RX, ry = RY) {
  return {
    x: CX + rx * Math.cos(angle),
    y: CY + ry * Math.sin(angle),
  };
}

function buildFrontWallPath(
  startAngle: number,
  endAngle: number
): string | null {
  const frontStart = Math.max(startAngle, 0);
  const frontEnd = Math.min(endAngle, Math.PI);

  if (frontEnd <= frontStart + 0.002) {
    return null;
  }

  const topStart = ellipsePoint(frontStart);
  const topEnd = ellipsePoint(frontEnd);

  return [
    `M ${topStart.x.toFixed(2)} ${topStart.y.toFixed(2)}`,
    `A ${RX} ${RY} 0 0 1 ${topEnd.x.toFixed(2)} ${topEnd.y.toFixed(2)}`,
    `L ${topEnd.x.toFixed(2)} ${(topEnd.y + DEPTH).toFixed(2)}`,
    `A ${RX} ${RY} 0 0 0 ${topStart.x.toFixed(2)} ${(topStart.y + DEPTH).toFixed(2)}`,
    'Z',
  ].join(' ');
}

function buildRadialWallPath(angle: number): string {
  const edge = ellipsePoint(angle);
  return [
    `M ${CX} ${CY}`,
    `L ${edge.x.toFixed(2)} ${edge.y.toFixed(2)}`,
    `L ${edge.x.toFixed(2)} ${(edge.y + DEPTH).toFixed(2)}`,
    `L ${CX} ${CY + DEPTH}`,
    'Z',
  ].join(' ');
}

function build3DSlices(
  items: ComputedFinancialRow[],
  total: number
): Slice3DGeometry[] {
  if (total <= 0) return [];

  const positiveItems = items.filter((item) => item.amount > 0);
  if (positiveItems.length === 0) return [];

  if (positiveItems.length === 1) {
    const only = positiveItems[0];
    const frontWallPath = buildFrontWallPath(0, Math.PI);
    return [
      {
        item: only,
        patternIndex: 0,
        topPath: '',
        frontWallPath,
        radialWallStartPath: '',
        radialWallEndPath: '',
        labelX: CX,
        labelY: CY,
        midAngleRad: -Math.PI / 2,
        isFullCircle: true,
        darkWallColor: shadeHexColor(only.color, -0.28),
        sideWallStartColor: shadeHexColor(only.color, -0.34),
        sideWallEndColor: shadeHexColor(only.color, -0.22),
      },
    ];
  }

  let currentAngle = -Math.PI / 2;
  return positiveItems.map((item, idx) => {
    const fraction = item.amount / total;
    const sweepAngle = fraction * Math.PI * 2;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweepAngle;
    const midAngle = startAngle + sweepAngle / 2;

    const startPt = ellipsePoint(startAngle);
    const endPt = ellipsePoint(endAngle);
    const largeArcFlag = sweepAngle > Math.PI ? 1 : 0;

    const topPath = [
      `M ${CX} ${CY}`,
      `L ${startPt.x.toFixed(2)} ${startPt.y.toFixed(2)}`,
      `A ${RX} ${RY} 0 ${largeArcFlag} 1 ${endPt.x.toFixed(2)} ${endPt.y.toFixed(2)}`,
      'Z',
    ].join(' ');

    const labelPt = ellipsePoint(midAngle, RX * 0.62, RY * 0.62);

    currentAngle = endAngle;

    return {
      item,
      patternIndex: idx % PATTERN_COUNT,
      topPath,
      frontWallPath: buildFrontWallPath(startAngle, endAngle),
      radialWallStartPath: buildRadialWallPath(startAngle),
      radialWallEndPath: buildRadialWallPath(endAngle),
      labelX: labelPt.x,
      labelY: labelPt.y,
      midAngleRad: midAngle,
      isFullCircle: false,
      darkWallColor: shadeHexColor(item.color, -0.28),
      sideWallStartColor: shadeHexColor(item.color, -0.36),
      sideWallEndColor: shadeHexColor(item.color, -0.2),
    };
  });
}

function getSwatchPatternStyle(
  usePatterns: boolean,
  patternIndex: number,
  color: string
): React.CSSProperties {
  if (!usePatterns) {
    return { backgroundColor: color };
  }
  switch (patternIndex % PATTERN_COUNT) {
    case 0:
      return { backgroundColor: color };
    case 1:
      return {
        backgroundColor: color,
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(255,255,255,0.45) 0 2px, transparent 2px 5px)',
      };
    case 2:
      return {
        backgroundColor: color,
        backgroundImage:
          'radial-gradient(rgba(255,255,255,0.65) 1.5px, transparent 1.5px)',
        backgroundSize: '5px 5px',
      };
    case 3:
      return {
        backgroundColor: color,
        backgroundImage:
          'repeating-linear-gradient(0deg, rgba(255,255,255,0.45) 0 2px, transparent 2px 5px)',
      };
    case 4:
      return {
        backgroundColor: color,
        backgroundImage:
          'repeating-linear-gradient(-45deg, rgba(255,255,255,0.45) 0 2px, transparent 2px 5px)',
      };
    default:
      return {
        backgroundColor: color,
        backgroundImage:
          'repeating-linear-gradient(90deg, rgba(255,255,255,0.45) 0 2px, transparent 2px 5px)',
      };
  }
}

export function PieChartCard({
  title,
  subtitle,
  items,
  total,
  emptyMessage,
  colorBlindMode = 'none',
  hideFinancialValues = false,
  reduceMotion = false,
}: PieChartCardProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const uid = useId().replace(/:/g, '');
  const usePatterns = colorBlindMode !== 'none';

  const positiveItems = items.filter((item) => item.amount > 0);
  const validPinnedId = positiveItems.some((i) => i.id === pinnedId) ? pinnedId : null;
  const activeId = hoveredId ?? validPinnedId;

  const slices = build3DSlices(items, total);
  const activeItem = positiveItems.find((i) => i.id === activeId) ?? null;

  const inactiveSlices = slices.filter((s) => s.item.id !== activeId);
  const activeSlice = slices.find((s) => s.item.id === activeId) ?? null;

  const togglePin = (id: string) => {
    setPinnedId((prev) => (prev === id ? null : id));
  };

  const renderSliceTopLabel = (slice: Slice3DGeometry) => {
    if (slice.item.percentage < 7.5) return null;
    return (
      <text
        x={slice.labelX}
        y={slice.labelY}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#ffffff"
        className="text-[11px] font-semibold font-tabular pointer-events-none select-none"
        style={{ textShadow: '0 1px 4px rgba(2, 6, 23, 0.9)' }}
      >
        {slice.item.percentage.toFixed(1).replace('.', ',')}%
      </text>
    );
  };

  const renderPatternOverlay = (slice: Slice3DGeometry) => {
    if (!usePatterns || slice.patternIndex === 0) return null;
    const fillUrl = `url(#cbPat-${slice.patternIndex}-${uid})`;
    if (slice.isFullCircle) {
      return (
        <ellipse
          cx={CX}
          cy={CY}
          rx={RX}
          ry={RY}
          fill={fillUrl}
          className="pointer-events-none"
        />
      );
    }
    return (
      <path d={slice.topPath} fill={fillUrl} className="pointer-events-none" />
    );
  };

  const chartSummaryText = positiveItems
    .map(
      (i) =>
        `${i.name.trim() || 'Item sem nome'}: ${formatMaskedMoney(i.amount, hideFinancialValues)} (${formatPercent(i.percentage)})`
    )
    .join(', ');

  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="surface-3d rounded-3xl p-5 flex flex-col gap-4"
    >
      {/* Cabeçalho do Gráfico */}
      <div className="border-b border-slate-200/80 dark:border-slate-700/80 pb-3">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
          <span>{subtitle}</span>
          <span className="font-tabular font-semibold text-slate-700 dark:text-slate-300">
            Total: {formatMaskedMoney(total, hideFinancialValues)}
          </span>
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
      </div>

      {slices.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 px-4 text-center">
          <svg
            viewBox="0 0 300 220"
            className="w-48 h-36 mb-3 text-slate-300 dark:text-slate-600"
            aria-hidden="true"
          >
            <ellipse
              cx={CX}
              cy={CY + DEPTH}
              rx={RX}
              ry={RY}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <ellipse
              cx={CX}
              cy={CY}
              rx={RX}
              ry={RY}
              fill="rgba(148, 163, 184, 0.16)"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
          </svg>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[240px]">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <>
          {/* Palco 3D do Gráfico em Pizza Extrudado */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex flex-col items-center pt-1"
          >
            <svg
              viewBox="0 0 300 218"
              className="w-full max-w-[285px] mx-auto h-auto select-none overflow-visible"
              role="img"
              aria-label={`${title} - Total ${formatMaskedMoney(total, hideFinancialValues)}. ${chartSummaryText}`}
            >
              <defs>
                {/* Brilho especular superior 3D */}
                <linearGradient
                  id={`topSheen-${uid}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
                  <stop offset="48%" stopColor="#ffffff" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.16" />
                </linearGradient>

                {/* Sombra cilíndrica na borda frontal */}
                <linearGradient
                  id={`wallShade-${uid}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor="#0f172a" stopOpacity="0.30" />
                  <stop offset="35%" stopColor="#ffffff" stopOpacity="0.08" />
                  <stop offset="70%" stopColor="#0f172a" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.34" />
                </linearGradient>

                {/* Sombra projetada no pedestal */}
                <radialGradient
                  id={`floorShadow-${uid}`}
                  cx="50%"
                  cy="50%"
                  r="50%"
                >
                  <stop offset="0%" stopColor="#0f172a" stopOpacity="0.30" />
                  <stop offset="65%" stopColor="#0f172a" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
                </radialGradient>

                {/* Padrões de textura para daltonismo */}
                <pattern
                  id={`cbPat-1-${uid}`}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth="2.5"
                  />
                </pattern>
                <pattern
                  id={`cbPat-2-${uid}`}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="4" cy="4" r="1.8" fill="rgba(255,255,255,0.55)" />
                </pattern>
                <pattern
                  id={`cbPat-3-${uid}`}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                >
                  <line
                    x1="0"
                    y1="4"
                    x2="8"
                    y2="4"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth="2.2"
                  />
                </pattern>
                <pattern
                  id={`cbPat-4-${uid}`}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(-45)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth="2.5"
                  />
                </pattern>
                <pattern
                  id={`cbPat-5-${uid}`}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                >
                  <line
                    x1="4"
                    y1="0"
                    x2="4"
                    y2="8"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth="2.2"
                  />
                </pattern>

                {/* Filtro de elevação para fatia destacada */}
                <filter
                  id={`liftShadow-${uid}`}
                  x="-20%"
                  y="-25%"
                  width="140%"
                  height="160%"
                >
                  <feDropShadow
                    dx="0"
                    dy="8"
                    stdDeviation="5"
                    floodColor="#0f172a"
                    floodOpacity="0.28"
                  />
                </filter>
              </defs>

              {/* Sombra projetada no plano 3D */}
              <ellipse
                cx={CX}
                cy={CY + DEPTH + 10}
                rx={RX + 14}
                ry={RY + 8}
                fill={`url(#floorShadow-${uid})`}
              />

              {/* Passagem 1: Paredes frontais extrudadas das fatias em repouso */}
              {inactiveSlices.map((slice) => {
                const isDimmed = activeId !== null;
                if (!slice.frontWallPath) return null;
                return (
                  <g
                    key={`wall-${slice.item.id}`}
                    style={{ opacity: isDimmed ? 0.65 : 1 }}
                    className="transition-opacity duration-150 pointer-events-none"
                  >
                    <path
                      d={slice.frontWallPath}
                      fill={slice.darkWallColor}
                      stroke={slice.darkWallColor}
                      strokeWidth={0.8}
                    />
                    <path
                      d={slice.frontWallPath}
                      fill={`url(#wallShade-${uid})`}
                    />
                  </g>
                );
              })}

              {/* Passagem 2: Faces superiores das fatias em repouso */}
              {inactiveSlices.map((slice) => {
                const isDimmed = activeId !== null;
                const sliceLabel = `${slice.item.name.trim() || 'Item sem nome'}: ${formatMaskedMoney(slice.item.amount, hideFinancialValues)}, ${formatPercent(slice.item.percentage)}`;
                return (
                  <g
                    key={`top-${slice.item.id}`}
                    tabIndex={0}
                    role="button"
                    aria-pressed={validPinnedId === slice.item.id}
                    aria-label={sliceLabel}
                    className="cursor-pointer transition-opacity duration-150 focus:outline-none"
                    style={{ opacity: isDimmed ? 0.65 : 1 }}
                    onMouseEnter={() => setHoveredId(slice.item.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(slice.item.id)}
                    onBlur={() => setHoveredId(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        togglePin(slice.item.id);
                      }
                    }}
                    onClick={() => togglePin(slice.item.id)}
                  >
                    {slice.isFullCircle ? (
                      <>
                        <ellipse
                          cx={CX}
                          cy={CY}
                          rx={RX}
                          ry={RY}
                          fill={slice.item.color}
                          stroke="#ffffff"
                          strokeWidth={1.75}
                        />
                        {renderPatternOverlay(slice)}
                        <ellipse
                          cx={CX}
                          cy={CY}
                          rx={RX}
                          ry={RY}
                          fill={`url(#topSheen-${uid})`}
                          className="pointer-events-none"
                        />
                      </>
                    ) : (
                      <>
                        <path
                          d={slice.topPath}
                          fill={slice.item.color}
                          stroke="#ffffff"
                          strokeWidth={1.75}
                          strokeLinejoin="round"
                        />
                        {renderPatternOverlay(slice)}
                        <path
                          d={slice.topPath}
                          fill={`url(#topSheen-${uid})`}
                          className="pointer-events-none"
                        />
                      </>
                    )}
                    {renderSliceTopLabel(slice)}
                  </g>
                );
              })}

              {/* Passagem 3: Fatia ativa flutuante em 3D */}
              {activeSlice && (
                <g
                  key={`active-${activeSlice.item.id}`}
                  transform={`translate(${(
                    Math.cos(activeSlice.midAngleRad) *
                    (activeSlice.isFullCircle ? 0 : 8)
                  ).toFixed(2)}, ${(
                    Math.sin(activeSlice.midAngleRad) *
                      (activeSlice.isFullCircle ? 0 : 4.5) -
                    10
                  ).toFixed(2)})`}
                  filter={`url(#liftShadow-${uid})`}
                  className="cursor-pointer"
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => togglePin(activeSlice.item.id)}
                >
                  {!activeSlice.isFullCircle && (
                    <>
                      <path
                        d={activeSlice.radialWallStartPath}
                        fill={activeSlice.sideWallStartColor}
                        stroke="rgba(255,255,255,0.28)"
                        strokeWidth={0.75}
                      />
                      <path
                        d={activeSlice.radialWallEndPath}
                        fill={activeSlice.sideWallEndColor}
                        stroke="rgba(255,255,255,0.28)"
                        strokeWidth={0.75}
                      />
                    </>
                  )}
                  {activeSlice.frontWallPath && (
                    <>
                      <path
                        d={activeSlice.frontWallPath}
                        fill={activeSlice.darkWallColor}
                        stroke={activeSlice.darkWallColor}
                        strokeWidth={0.8}
                      />
                      <path
                        d={activeSlice.frontWallPath}
                        fill={`url(#wallShade-${uid})`}
                      />
                    </>
                  )}
                  {activeSlice.isFullCircle ? (
                    <>
                      <ellipse
                        cx={CX}
                        cy={CY}
                        rx={RX}
                        ry={RY}
                        fill={activeSlice.item.color}
                        stroke="#ffffff"
                        strokeWidth={2.25}
                      />
                      {renderPatternOverlay(activeSlice)}
                      <ellipse
                        cx={CX}
                        cy={CY}
                        rx={RX}
                        ry={RY}
                        fill={`url(#topSheen-${uid})`}
                        className="pointer-events-none"
                      />
                    </>
                  ) : (
                    <>
                      <path
                        d={activeSlice.topPath}
                        fill={activeSlice.item.color}
                        stroke="#ffffff"
                        strokeWidth={2.25}
                        strokeLinejoin="round"
                      />
                      {renderPatternOverlay(activeSlice)}
                      <path
                        d={activeSlice.topPath}
                        fill={`url(#topSheen-${uid})`}
                        className="pointer-events-none"
                      />
                    </>
                  )}
                  {renderSliceTopLabel(activeSlice)}
                </g>
              )}
            </svg>

            {/* Barra de leitura interativa */}
            <div className="w-full min-h-[36px] mt-2 px-3 py-1.5 rounded-xl bg-slate-100/85 dark:bg-slate-900/85 flex items-center justify-between gap-2 text-xs">
              {activeItem ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-xs shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_0_rgba(15,23,42,0.25)]"
                      style={getSwatchPatternStyle(
                        usePatterns,
                        positiveItems.findIndex((i) => i.id === activeItem.id),
                        activeItem.color
                      )}
                    />
                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                      {activeItem.name.trim() || 'Item sem nome'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-tabular">
                    <span className="text-slate-700 dark:text-slate-300">
                      {formatMaskedMoney(activeItem.amount, hideFinancialValues)}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatPercent(activeItem.percentage)}
                    </span>
                    {validPinnedId === activeItem.id && (
                      <button
                        type="button"
                        onClick={() => setPinnedId(null)}
                        aria-label="Desafixar fatia selecionada"
                        title="Soltar seleção"
                        className="h-5 w-5 rounded-full inline-flex items-center justify-center bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <span className="text-slate-500 dark:text-slate-400 w-full text-center">
                  Toque ou clique em uma fatia para destacar e fixar
                </span>
              )}
            </div>
          </motion.div>

          {/* Legenda Completa Clicável */}
          <ul className="divide-y divide-slate-200/70 dark:divide-slate-700/70 border-t border-slate-200/80 dark:border-slate-700/80 pt-1">
            {positiveItems.map((item, idx) => {
              const isActive = activeId === item.id;
              const isPinned = validPinnedId === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => togglePin(item.id)}
                    aria-pressed={isPinned}
                    className={`w-full py-2 px-2 flex items-center justify-between gap-3 text-xs rounded-xl transition-all duration-150 cursor-pointer text-left ${
                      isActive
                        ? 'bg-blue-50/90 dark:bg-sky-950/60 ring-1 ring-blue-200 dark:ring-sky-500/40'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/55'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-xs shrink-0 border border-slate-900/15 dark:border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_0_rgba(15,23,42,0.25)]"
                        style={getSwatchPatternStyle(
                          usePatterns,
                          idx,
                          item.color
                        )}
                        aria-hidden="true"
                      />
                      <span
                        className="font-medium text-slate-800 dark:text-slate-100 truncate"
                        title={item.name.trim() || 'Item sem nome'}
                      >
                        {item.name.trim() || 'Item sem nome'}
                      </span>
                      {usePatterns && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                          {COLORBLIND_PATTERN_LABELS[idx % PATTERN_COUNT]}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-tabular">
                      <span className="text-slate-600 dark:text-slate-400">
                        {formatMaskedMoney(item.amount, hideFinancialValues)}
                      </span>
                      <span className="w-14 text-right font-semibold text-slate-900 dark:text-white">
                        {formatPercent(item.percentage)}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </motion.article>
  );
}

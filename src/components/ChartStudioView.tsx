import React, { useMemo, useRef } from 'react';
import {
  Activity,
  BarChart2,
  BarChart3,
  BarChartHorizontal,
  CircleDot,
  Download,
  Layers,
  PieChart as PieChartIcon,
  Radar as RadarIcon,
  TrendingUp,
} from 'lucide-react';
import { AggregationType, ChartConfig, ChartType, DataRow, Dataset, SortMode } from '../types/data';
import { downloadTextFile, getDimensionColumns, getNumericColumns } from '../utils/dataEngine';
import { ChartRenderer } from './ChartRenderer';

interface ChartStudioViewProps {
  dataset: Dataset;
  filteredRows: DataRow[];
  config: ChartConfig;
  onChangeConfig: (next: ChartConfig) => void;
  darkMode: boolean;
  onCrossFilter: (colKey: string, value: string) => void;
}

const CHART_TYPE_OPTIONS: Array<{
  id: ChartType;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'bar', label: 'Bar', icon: BarChart3 },
  { id: 'horizontal-bar', label: 'Horizontal', icon: BarChartHorizontal },
  { id: 'stacked-bar', label: 'Stacked', icon: Layers },
  { id: 'line', label: 'Line', icon: TrendingUp },
  { id: 'area', label: 'Area', icon: Activity },
  { id: 'donut', label: 'Donut', icon: PieChartIcon },
  { id: 'pie', label: 'Pie', icon: PieChartIcon },
  { id: 'scatter', label: 'Scatter', icon: CircleDot },
  { id: 'radar', label: 'Radar', icon: RadarIcon },
  { id: 'histogram', label: 'Histogram', icon: BarChart2 },
];

export const ChartStudioView: React.FC<ChartStudioViewProps> = ({
  dataset,
  filteredRows,
  config,
  onChangeConfig,
  darkMode,
  onCrossFilter,
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const numericCols = useMemo(() => getNumericColumns(dataset.columns), [dataset.columns]);
  const dimCols = useMemo(() => getDimensionColumns(dataset.columns), [dataset.columns]);

  const toggleYColumn = (colKey: string) => {
    const exists = config.yColumns.includes(colKey);
    if (exists) {
      onChangeConfig({
        ...config,
        yColumns: config.yColumns.filter((k) => k !== colKey),
      });
    } else {
      onChangeConfig({
        ...config,
        yColumns: [...config.yColumns, colKey],
      });
    }
  };

  const handleDownloadSvg = () => {
    const svgEl = chartContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const cloned = svgEl.cloneNode(true) as SVGSVGElement;
    cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(cloned);
    const filename = `${dataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${config.chartType}.svg`;
    downloadTextFile(filename, serialized, 'image/svg+xml;charset=utf-8');
  };

  const isScatter = config.chartType === 'scatter';
  const isHistogram = config.chartType === 'histogram';
  const isProportional = config.chartType === 'pie' || config.chartType === 'donut';
  const supportsPivot =
    config.chartType === 'bar' ||
    config.chartType === 'stacked-bar' ||
    config.chartType === 'line' ||
    config.chartType === 'area' ||
    config.chartType === 'scatter';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Configuration Panel */}
      <aside className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Visualization Type
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 xl:grid-cols-2 gap-2 mt-3">
            {CHART_TYPE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = config.chartType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    const next: ChartConfig = { ...config, chartType: opt.id };
                    if (opt.id === 'scatter' && numericCols.length >= 2) {
                      if (!numericCols.some((c) => c.key === config.xColumn)) {
                        next.xColumn = numericCols[0].key;
                      }
                      const secondNum =
                        numericCols.find((c) => c.key !== next.xColumn)?.key || numericCols[0].key;
                      next.yColumns = [secondNum];
                    } else if (opt.id !== 'scatter' && isScatter && dimCols.length > 0) {
                      next.xColumn = dimCols[0].key;
                    }
                    onChangeConfig(next);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-4">
          {/* X Axis / Dimension */}
          {!isHistogram && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {isScatter ? 'X-Axis (Numeric)' : isProportional ? 'Slice Dimension' : 'X-Axis / Category'}
              </label>
              <select
                value={config.xColumn}
                onChange={(e) => onChangeConfig({ ...config, xColumn: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              >
                {(isScatter ? numericCols : dataset.columns).map((col) => (
                  <option key={col.key} value={col.key}>
                    {col.label} ({col.type})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Y Axis / Metrics */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {isHistogram
                  ? 'Distribution Metric'
                  : isScatter
                    ? 'Y-Axis (Numeric)'
                    : isProportional || config.groupByColumn
                      ? 'Value Metric'
                      : 'Y-Axis Metrics (Multi-select)'}
              </label>
              {!isHistogram && !isScatter && !isProportional && config.yColumns.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeConfig({ ...config, yColumns: [] })}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Use Row Count
                </button>
              )}
            </div>

            {numericCols.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No numeric columns detected; plotting row counts.
              </p>
            ) : isHistogram || isScatter || isProportional || Boolean(config.groupByColumn) ? (
              <select
                value={config.yColumns[0] || ''}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    yColumns: e.target.value ? [e.target.value] : [],
                  })
                }
                className="w-full h-9 px-3 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              >
                {!isHistogram && !isScatter && <option value="">Row Count</option>}
                {numericCols.map((col) => (
                  <option key={col.key} value={col.key}>
                    {col.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {numericCols.map((col) => {
                  const checked = config.yColumns.includes(col.key);
                  return (
                    <label
                      key={col.key}
                      className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200'
                          : 'bg-slate-50/60 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleYColumn(col.key)}
                          className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600"
                        />
                        <span className="truncate font-medium">{col.label}</span>
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">{col.type}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Series Split / Group By */}
          {supportsPivot && dimCols.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {isScatter ? 'Color By Category (Optional)' : 'Split Series By (Optional)'}
              </label>
              <select
                value={config.groupByColumn || ''}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    groupByColumn: e.target.value || undefined,
                  })
                }
                className="w-full h-9 px-3 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              >
                <option value="">None</option>
                {dimCols
                  .filter((d) => d.key !== config.xColumn)
                  .map((col) => (
                    <option key={col.key} value={col.key}>
                      {col.label} ({col.uniqueCount} values)
                    </option>
                  ))}
              </select>
            </div>
          )}

          {/* Aggregation + Sort Row */}
          {!isScatter && !isHistogram && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Aggregation
                </label>
                <select
                  value={config.aggregation}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      aggregation: e.target.value as AggregationType,
                    })
                  }
                  className="w-full h-9 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                >
                  <option value="sum">Sum</option>
                  <option value="avg">Average</option>
                  <option value="median">Median</option>
                  <option value="count">Count</option>
                  <option value="min">Minimum</option>
                  <option value="max">Maximum</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Sort Order
                </label>
                <select
                  value={config.sortMode}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      sortMode: e.target.value as SortMode,
                    })
                  }
                  className="w-full h-9 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                >
                  <option value="default">Source Order</option>
                  <option value="value-desc">Highest First</option>
                  <option value="value-asc">Lowest First</option>
                  <option value="label-asc">Label A–Z</option>
                  <option value="label-desc">Label Z–A</option>
                </select>
              </div>
            </div>
          )}

          {/* Top-N & Display Options */}
          {!isScatter && !isHistogram && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Limit Categories
              </label>
              <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {[0, 5, 10, 15].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, topN: n })}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      config.topN === n
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {n === 0 ? 'All' : `Top ${n}`}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-5 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showGrid}
                onChange={(e) => onChangeConfig({ ...config, showGrid: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600"
              />
              <span>Show gridlines</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={config.showLegend}
                onChange={(e) => onChangeConfig({ ...config, showLegend: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600"
              />
              <span>Show legend</span>
            </label>
          </div>
        </div>
      </aside>

      {/* Main Chart Viewport */}
      <section className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isHistogram
                ? `Distribution of ${
                    dataset.columns.find((c) => c.key === config.yColumns[0])?.label || 'Metric'
                  }`
                : isScatter
                  ? `${dataset.columns.find((c) => c.key === config.xColumn)?.label || 'X'} vs ${
                      dataset.columns.find((c) => c.key === config.yColumns[0])?.label || 'Y'
                    }`
                  : `${
                      config.yColumns.length > 0
                        ? config.yColumns
                            .map((k) => dataset.columns.find((c) => c.key === k)?.label || k)
                            .join(', ')
                        : 'Record Count'
                    } by ${dataset.columns.find((c) => c.key === config.xColumn)?.label || config.xColumn}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {CHART_TYPE_OPTIONS.find((o) => o.id === config.chartType)?.label} chart
              {!isScatter && !isHistogram && ` · ${config.aggregation.toUpperCase()} aggregation`}
              {config.groupByColumn && ` · Split by ${dataset.columns.find((c) => c.key === config.groupByColumn)?.label}`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="h-9 px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export SVG</span>
          </button>
        </div>

        <div ref={chartContainerRef}>
          <ChartRenderer
            dataset={dataset}
            rows={filteredRows}
            config={config}
            height={480}
            darkMode={darkMode}
            onSelectCategory={onCrossFilter}
          />
        </div>
      </section>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Upload } from 'lucide-react';
import { ChartConfig, ChartType, DataRow, Dataset } from '../types/data';
import {
  formatMetricValue,
  getDimensionColumns,
  getNumericColumns,
  parseNumericValue,
} from '../utils/dataEngine';
import { ChartRenderer } from './ChartRenderer';

interface OverviewViewProps {
  dataset: Dataset;
  filteredRows: DataRow[];
  darkMode: boolean;
  onOpenImport: () => void;
  onOpenStudioWithConfig: (config: ChartConfig) => void;
  onCrossFilter: (colKey: string, value: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  dataset,
  filteredRows,
  darkMode,
  onOpenImport,
  onOpenStudioWithConfig,
  onCrossFilter,
}) => {
  const numericCols = useMemo(() => getNumericColumns(dataset.columns), [dataset.columns]);
  const dimCols = useMemo(() => getDimensionColumns(dataset.columns), [dataset.columns]);

  const defaultPrimaryX = useMemo(() => {
    const dateCol = dimCols.find((d) => d.type === 'date');
    return dateCol?.key || dimCols[0]?.key || dataset.columns[0]?.key || '';
  }, [dimCols, dataset.columns]);

  const defaultBreakdownX = useMemo(() => {
    const catCol = dimCols.find((d) => d.key !== defaultPrimaryX && d.type === 'category');
    return catCol?.key || dimCols.find((d) => d.key !== defaultPrimaryX)?.key || defaultPrimaryX;
  }, [dimCols, defaultPrimaryX]);

  const defaultGroupCol = useMemo(() => {
    return dimCols.find((d) => d.key !== defaultPrimaryX && d.uniqueCount <= 8)?.key || '';
  }, [dimCols, defaultPrimaryX]);

  const [primaryType, setPrimaryType] = useState<ChartType>('area');
  const [primaryX, setPrimaryX] = useState<string>(defaultPrimaryX);
  const [primaryMetric, setPrimaryMetric] = useState<string>(numericCols[0]?.key || '');

  const [breakdownType, setBreakdownType] = useState<'donut' | 'horizontal-bar'>('donut');
  const [breakdownX, setBreakdownX] = useState<string>(defaultBreakdownX);

  const [distMetric, setDistMetric] = useState<string>(
    numericCols[1]?.key || numericCols[0]?.key || ''
  );

  // Sync defaults when dataset changes
  useEffect(() => {
    const hasDate = dimCols.some((d) => d.type === 'date');
    setPrimaryType(hasDate ? 'area' : 'bar');
    setPrimaryX(defaultPrimaryX);
    setPrimaryMetric(numericCols[0]?.key || '');
    setBreakdownX(defaultBreakdownX);
    setDistMetric(numericCols[1]?.key || numericCols[0]?.key || '');
  }, [dataset.id, defaultPrimaryX, defaultBreakdownX, dimCols, numericCols]);

  // Compute top 4 KPI cards dynamically from filtered rows
  const kpis = useMemo(() => {
    if (numericCols.length === 0) {
      return [
        {
          label: 'Total Records',
          value: filteredRows.length.toLocaleString(),
          subtext: `of ${dataset.rows.length.toLocaleString()} total rows`,
        },
        {
          label: 'Dimensions',
          value: String(dataset.columns.length),
          subtext: 'columns detected',
        },
      ];
    }

    return numericCols.slice(0, 4).map((col) => {
      const vals = filteredRows
        .map((r) => parseNumericValue(r[col.key]))
        .filter((v): v is number => v !== null);
      const sum = vals.reduce((a, b) => a + b, 0);
      const avg = vals.length > 0 ? sum / vals.length : 0;
      const min = vals.length > 0 ? Math.min(...vals) : 0;
      const max = vals.length > 0 ? Math.max(...vals) : 0;

      const isAvgPrimary = col.type === 'percent';
      return {
        label: isAvgPrimary ? `Avg. ${col.label}` : `Total ${col.label}`,
        value: formatMetricValue(isAvgPrimary ? avg : sum, col, Math.abs(sum) >= 1_000_000),
        subtext: isAvgPrimary
          ? `Range ${formatMetricValue(min, col)} – ${formatMetricValue(max, col)}`
          : `Avg ${formatMetricValue(avg, col, true)} · Max ${formatMetricValue(max, col, true)}`,
      };
    });
  }, [numericCols, filteredRows, dataset.rows.length, dataset.columns.length]);

  const primaryConfig: ChartConfig = {
    chartType: primaryType,
    xColumn: primaryX,
    yColumns: primaryMetric ? [primaryMetric] : [],
    aggregation: numericCols.find((c) => c.key === primaryMetric)?.type === 'percent' ? 'avg' : 'sum',
    sortMode: dimCols.find((d) => d.key === primaryX)?.type === 'date' ? 'default' : 'value-desc',
    groupByColumn: primaryType === 'stacked-bar' ? defaultGroupCol : undefined,
    showGrid: true,
    showLegend: true,
    topN: 0,
  };

  const breakdownConfig: ChartConfig = {
    chartType: breakdownType,
    xColumn: breakdownX,
    yColumns: primaryMetric ? [primaryMetric] : [],
    aggregation: numericCols.find((c) => c.key === primaryMetric)?.type === 'percent' ? 'avg' : 'sum',
    sortMode: 'value-desc',
    showGrid: true,
    showLegend: true,
    topN: 8,
  };

  const distributionConfig: ChartConfig = {
    chartType: 'histogram',
    xColumn: primaryX,
    yColumns: distMetric ? [distMetric] : [],
    aggregation: 'count',
    sortMode: 'default',
    showGrid: true,
    showLegend: false,
    topN: 0,
  };

  return (
    <div className="space-y-6">
      {/* Sample Dataset Banner */}
      {dataset.isSample && (
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="text-sm text-slate-600 dark:text-slate-300">
            <span className="font-medium text-slate-900 dark:text-slate-100">
              Viewing sample dataset.
            </span>{' '}
            Import your own CSV, TSV, or JSON file directly, or share your data in chat to pre-configure this dashboard.
          </div>
          <button
            type="button"
            onClick={onOpenImport}
            className="px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Your Data</span>
          </button>
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <section aria-label="Key summary metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {kpi.label}
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
              {kpi.value}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              {kpi.subtext}
            </div>
          </div>
        ))}
      </section>

      {/* Primary Focal Visualization */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {primaryMetric
                ? `${numericCols.find((c) => c.key === primaryMetric)?.label || primaryMetric} by ${
                    dataset.columns.find((c) => c.key === primaryX)?.label || primaryX
                  }`
                : `Record Count by ${dataset.columns.find((c) => c.key === primaryX)?.label || primaryX}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Click any bar to cross-filter · Switch chart style or dimensions inline
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Dimension / Metric selects */}
            {dimCols.length > 1 && (
              <select
                aria-label="Primary X axis"
                value={primaryX}
                onChange={(e) => setPrimaryX(e.target.value)}
                className="h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
              >
                {dataset.columns.map((c) => (
                  <option key={c.key} value={c.key}>
                    Axis: {c.label}
                  </option>
                ))}
              </select>
            )}

            {numericCols.length > 0 && (
              <select
                aria-label="Primary metric"
                value={primaryMetric}
                onChange={(e) => setPrimaryMetric(e.target.value)}
                className="h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
              >
                {numericCols.map((c) => (
                  <option key={c.key} value={c.key}>
                    Metric: {c.label}
                  </option>
                ))}
              </select>
            )}

            {/* Chart Type Segmented Control */}
            <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'area', label: 'Area' },
                  { id: 'line', label: 'Line' },
                  { id: 'bar', label: 'Bar' },
                  { id: 'stacked-bar', label: 'Stacked' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPrimaryType(t.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    primaryType === t.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onOpenStudioWithConfig(primaryConfig)}
              className="h-8 px-2.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <span>Customize</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <ChartRenderer
          dataset={dataset}
          rows={filteredRows}
          config={primaryConfig}
          height={340}
          darkMode={darkMode}
          onSelectCategory={onCrossFilter}
        />
      </section>

      {/* Secondary 2-Column Analytical Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Category Share / Ranking */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Breakdown by {dataset.columns.find((c) => c.key === breakdownX)?.label || breakdownX}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Proportional share & ranking · Click to filter
              </p>
            </div>
            <div className="flex items-center gap-2">
              {dimCols.length > 1 && (
                <select
                  aria-label="Breakdown dimension"
                  value={breakdownX}
                  onChange={(e) => setBreakdownX(e.target.value)}
                  className="h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
                >
                  {dimCols.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setBreakdownType('donut')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    breakdownType === 'donut'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Donut
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownType('horizontal-bar')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    breakdownType === 'horizontal-bar'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Ranked
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1">
            <ChartRenderer
              dataset={dataset}
              rows={filteredRows}
              config={breakdownConfig}
              height={300}
              darkMode={darkMode}
              onSelectCategory={onCrossFilter}
            />
          </div>
        </div>

        {/* Distribution Histogram */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Value Distribution
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Frequency histogram across numeric intervals
              </p>
            </div>
            {numericCols.length > 0 && (
              <select
                aria-label="Distribution metric"
                value={distMetric}
                onChange={(e) => setDistMetric(e.target.value)}
                className="h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
              >
                {numericCols.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex-1">
            {numericCols.length > 0 ? (
              <ChartRenderer
                dataset={dataset}
                rows={filteredRows}
                config={distributionConfig}
                height={300}
                darkMode={darkMode}
              />
            ) : (
              <div className="h-[300px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                Add a numeric column to inspect value distributions.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

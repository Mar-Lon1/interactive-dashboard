import React, { useEffect, useMemo, useState } from 'react';
import { ChartConfig, ChartType, DataRow, Dataset } from '../types/data';
import { getDimensionColumns, getNumericColumns } from '../utils/dataEngine';
import { ChartRenderer } from './ChartRenderer';
import { CorrelationMatrix } from './CorrelationMatrix';

interface CompareViewProps {
  dataset: Dataset;
  filteredRows: DataRow[];
  darkMode: boolean;
  onCrossFilter: (colKey: string, value: string) => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  dataset,
  filteredRows,
  darkMode,
  onCrossFilter,
}) => {
  const numericCols = useMemo(() => getNumericColumns(dataset.columns), [dataset.columns]);
  const dimCols = useMemo(() => getDimensionColumns(dataset.columns), [dataset.columns]);

  const [scatterPair, setScatterPair] = useState<[string, string]>(() => [
    numericCols[0]?.key || '',
    numericCols[1]?.key || numericCols[0]?.key || '',
  ]);
  const [scatterGroup, setScatterGroup] = useState<string>(dimCols[1]?.key || dimCols[0]?.key || '');

  // Dual side-by-side comparison panels
  const [leftType, setLeftType] = useState<ChartType>('bar');
  const [leftDim, setLeftDim] = useState<string>(dimCols[0]?.key || dataset.columns[0]?.key || '');
  const [leftMetric, setLeftMetric] = useState<string>(numericCols[0]?.key || '');

  const [rightType, setRightType] = useState<ChartType>('radar');
  const [rightDim, setRightDim] = useState<string>(
    dimCols[1]?.key || dimCols[0]?.key || dataset.columns[0]?.key || ''
  );
  const [rightMetric, setRightMetric] = useState<string>(
    numericCols[1]?.key || numericCols[0]?.key || ''
  );

  useEffect(() => {
    setScatterPair([numericCols[0]?.key || '', numericCols[1]?.key || numericCols[0]?.key || '']);
    setScatterGroup(dimCols.find((d) => d.type === 'category')?.key || '');
    setLeftDim(dimCols[0]?.key || dataset.columns[0]?.key || '');
    setLeftMetric(numericCols[0]?.key || '');
    setRightDim(dimCols[1]?.key || dimCols[0]?.key || dataset.columns[0]?.key || '');
    setRightMetric(numericCols[1]?.key || numericCols[0]?.key || '');
  }, [dataset.id, dimCols, numericCols, dataset.columns]);

  const scatterConfig: ChartConfig = {
    chartType: 'scatter',
    xColumn: scatterPair[0],
    yColumns: scatterPair[1] ? [scatterPair[1]] : [],
    groupByColumn: scatterGroup || undefined,
    aggregation: 'sum',
    sortMode: 'default',
    showGrid: true,
    showLegend: true,
    topN: 0,
  };

  const leftConfig: ChartConfig = {
    chartType: leftType,
    xColumn: leftDim,
    yColumns: leftMetric ? [leftMetric] : [],
    aggregation: 'sum',
    sortMode: 'value-desc',
    showGrid: true,
    showLegend: true,
    topN: 10,
  };

  const rightConfig: ChartConfig = {
    chartType: rightType,
    xColumn: rightDim,
    yColumns: rightMetric ? [rightMetric] : [],
    aggregation: 'sum',
    sortMode: 'value-desc',
    showGrid: true,
    showLegend: true,
    topN: 10,
  };

  return (
    <div className="space-y-6">
      {/* Correlation Matrix + Paired Scatter Inspector */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
          <div className="pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pearson Correlation Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Linear relationship strength across numeric columns
            </p>
          </div>
          <CorrelationMatrix
            dataset={dataset}
            rows={filteredRows}
            selectedPair={scatterPair[0] && scatterPair[1] ? scatterPair : null}
            onSelectPair={(a, b) => setScatterPair([a, b])}
          />
        </div>

        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Pairwise Scatter Inspector
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {dataset.columns.find((c) => c.key === scatterPair[0])?.label || 'X'} vs{' '}
                {dataset.columns.find((c) => c.key === scatterPair[1])?.label || 'Y'}
              </p>
            </div>
            {dimCols.length > 0 && (
              <select
                aria-label="Color scatter by category"
                value={scatterGroup}
                onChange={(e) => setScatterGroup(e.target.value)}
                className="h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
              >
                <option value="">No Grouping</option>
                {dimCols.map((d) => (
                  <option key={d.key} value={d.key}>
                    Color: {d.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex-1">
            <ChartRenderer
              dataset={dataset}
              rows={filteredRows}
              config={scatterConfig}
              height={320}
              darkMode={darkMode}
            />
          </div>
        </div>
      </section>

      {/* Side-by-Side Independent Comparison Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Comparison View A */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Comparison Panel A
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Panel A chart type"
                value={leftType}
                onChange={(e) => setLeftType(e.target.value as ChartType)}
                className="h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
              >
                <option value="bar">Bar</option>
                <option value="horizontal-bar">Horizontal Bar</option>
                <option value="line">Line</option>
                <option value="area">Area</option>
                <option value="donut">Donut</option>
                <option value="radar">Radar</option>
              </select>
              <select
                aria-label="Panel A dimension"
                value={leftDim}
                onChange={(e) => setLeftDim(e.target.value)}
                className="h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
              >
                {dataset.columns.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              {numericCols.length > 0 && (
                <select
                  aria-label="Panel A metric"
                  value={leftMetric}
                  onChange={(e) => setLeftMetric(e.target.value)}
                  className="h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
                >
                  {numericCols.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <div className="flex-1">
            <ChartRenderer
              dataset={dataset}
              rows={filteredRows}
              config={leftConfig}
              height={300}
              darkMode={darkMode}
              onSelectCategory={onCrossFilter}
            />
          </div>
        </div>

        {/* Comparison View B */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Comparison Panel B
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Panel B chart type"
                value={rightType}
                onChange={(e) => setRightType(e.target.value as ChartType)}
                className="h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
              >
                <option value="radar">Radar</option>
                <option value="donut">Donut</option>
                <option value="pie">Pie</option>
                <option value="bar">Bar</option>
                <option value="horizontal-bar">Horizontal Bar</option>
                <option value="line">Line</option>
                <option value="area">Area</option>
              </select>
              <select
                aria-label="Panel B dimension"
                value={rightDim}
                onChange={(e) => setRightDim(e.target.value)}
                className="h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
              >
                {dataset.columns.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              {numericCols.length > 0 && (
                <select
                  aria-label="Panel B metric"
                  value={rightMetric}
                  onChange={(e) => setRightMetric(e.target.value)}
                  className="h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
                >
                  {numericCols.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <div className="flex-1">
            <ChartRenderer
              dataset={dataset}
              rows={filteredRows}
              config={rightConfig}
              height={300}
              darkMode={darkMode}
              onSelectCategory={onCrossFilter}
            />
          </div>
        </div>
      </section>
    </div>
  );
};

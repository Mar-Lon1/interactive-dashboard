import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ChartConfig, ColumnSchema, DataRow, Dataset } from '../types/data';
import {
  aggregateChartData,
  aggregatePivotedData,
  buildHistogramBins,
  CHART_PALETTE,
  formatMetricValue,
  getNumericColumns,
  parseNumericValue,
} from '../utils/dataEngine';

interface ChartRendererProps {
  dataset: Dataset;
  rows: DataRow[];
  config: ChartConfig;
  height?: number;
  darkMode: boolean;
  onSelectCategory?: (columnKey: string, value: string) => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
    dataKey?: string;
    payload?: Record<string, unknown>;
  }>;
  label?: string | number;
  colMap: Map<string, ColumnSchema>;
  isCountMode: boolean;
}

function AnalyticalTooltip({ active, payload, label, colMap, isCountMode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg px-3.5 py-2.5 text-xs min-w-[160px]">
      {label !== undefined && label !== '' && (
        <div className="font-medium text-slate-900 dark:text-slate-100 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800 truncate max-w-[240px]">
          {String(label)}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const key = String(entry.dataKey || entry.name || '');
          const col = isCountMode ? undefined : colMap.get(key);
          const numVal = typeof entry.value === 'number' ? entry.value : Number(entry.value);
          const formatted = Number.isFinite(numVal)
            ? formatMetricValue(numVal, col)
            : String(entry.value ?? '—');

          return (
            <div key={`${key}-${idx}`} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: entry.color || CHART_PALETTE[idx % CHART_PALETTE.length] }}
                />
                <span className="text-slate-600 dark:text-slate-300 truncate max-w-[150px]">
                  {col ? col.label : String(entry.name || key)}
                </span>
              </div>
              <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {formatted}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const ChartRenderer: React.FC<ChartRendererProps> = ({
  dataset,
  rows,
  config,
  height = 360,
  darkMode,
  onSelectCategory,
}) => {
  const colMap = useMemo(() => {
    const map = new Map<string, ColumnSchema>();
    dataset.columns.forEach((c) => map.set(c.key, c));
    return map;
  }, [dataset.columns]);

  const numericCols = useMemo(() => getNumericColumns(dataset.columns), [dataset.columns]);

  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';

  const isPivoted =
    Boolean(config.groupByColumn) &&
    config.groupByColumn !== config.xColumn &&
    (config.chartType === 'stacked-bar' ||
      config.chartType === 'bar' ||
      config.chartType === 'line' ||
      config.chartType === 'area');

  const activeYCols = config.yColumns.length > 0 ? config.yColumns : [];
  const primaryYCol = activeYCols[0] ? colMap.get(activeYCols[0]) : undefined;
  const isCountMode = activeYCols.length === 0 || config.aggregation === 'count';

  // Standard or pivoted aggregated dataset
  const { chartData, seriesKeys } = useMemo(() => {
    if (config.chartType === 'histogram') {
      const targetCol = activeYCols[0] || numericCols[0]?.key || '';
      if (!targetCol) return { chartData: [], seriesKeys: [] };
      return {
        chartData: buildHistogramBins(rows, targetCol, 12),
        seriesKeys: ['Frequency'],
      };
    }

    if (isPivoted && config.groupByColumn) {
      const pivoted = aggregatePivotedData(
        rows,
        config.xColumn,
        config.groupByColumn,
        activeYCols[0] || '',
        config.aggregation,
        config.sortMode,
        config.topN
      );
      return { chartData: pivoted.data, seriesKeys: pivoted.seriesKeys };
    }

    const data = aggregateChartData(
      rows,
      config.xColumn,
      activeYCols,
      config.aggregation,
      config.sortMode,
      config.topN
    );
    return {
      chartData: data,
      seriesKeys: activeYCols.length > 0 ? activeYCols : ['Count'],
    };
  }, [
    rows,
    config.chartType,
    config.xColumn,
    config.groupByColumn,
    config.aggregation,
    config.sortMode,
    config.topN,
    activeYCols,
    isPivoted,
    numericCols,
  ]);

  // Scatter data (row-level pairs of two numeric columns)
  const scatterGroups = useMemo(() => {
    if (config.chartType !== 'scatter') return [];
    const xKey = colMap.get(config.xColumn) && numericCols.some((c) => c.key === config.xColumn)
      ? config.xColumn
      : numericCols[0]?.key;
    const yKey =
      activeYCols.find((k) => k !== xKey) ||
      numericCols.find((c) => c.key !== xKey)?.key ||
      numericCols[0]?.key;

    if (!xKey || !yKey) return [];

    const groupKey = config.groupByColumn || '';
    const map = new Map<string, Array<{ x: number; y: number; label: string }>>();

    const firstDim = dataset.columns.find((c) => c.type === 'category' || c.type === 'text' || c.type === 'date');

    for (const row of rows) {
      const xVal = parseNumericValue(row[xKey]);
      const yVal = parseNumericValue(row[yKey]);
      if (xVal === null || yVal === null) continue;
      const gName = groupKey ? String(row[groupKey] ?? '(Blank)') : 'Records';
      const label = firstDim ? String(row[firstDim.key] ?? '') : '';
      if (!map.has(gName)) map.set(gName, []);
      map.get(gName)!.push({ x: xVal, y: yVal, label });
    }

    return Array.from(map.entries())
      .slice(0, 8)
      .map(([name, points], idx) => ({
        name,
        points,
        xKey,
        yKey,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      }));
  }, [config.chartType, config.xColumn, config.groupByColumn, activeYCols, numericCols, rows, colMap, dataset.columns]);

  if (rows.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex flex-col items-center justify-center text-center px-6 text-slate-500 dark:text-slate-400"
      >
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          No matching records for current filters
        </p>
        <p className="text-xs mt-1">
          Clear or adjust active filters to restore the visualization.
        </p>
      </div>
    );
  }

  if (config.chartType === 'scatter') {
    if (numericCols.length < 2 || scatterGroups.length === 0) {
      return (
        <div
          style={{ height }}
          className="flex flex-col items-center justify-center text-center px-6 text-slate-500 dark:text-slate-400"
        >
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Scatter plot requires at least two numeric columns
          </p>
          <p className="text-xs mt-1">
            Switch to Bar, Line, or Donut to visualize categorical dimensions.
          </p>
        </div>
      );
    }

    const xCol = colMap.get(scatterGroups[0].xKey);
    const yCol = colMap.get(scatterGroups[0].yKey);

    return (
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 16, right: 24, bottom: 20, left: 12 }}>
            {config.showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />}
            <XAxis
              type="number"
              dataKey="x"
              name={xCol?.label || 'X'}
              stroke={axisColor}
              tick={{ fill: axisColor, fontSize: 11 }}
              tickFormatter={(v) => formatMetricValue(v, xCol, true)}
              label={{
                value: xCol?.label || '',
                position: 'insideBottom',
                offset: -10,
                fill: axisColor,
                fontSize: 11,
              }}
            />
            <YAxis
              type="number"
              dataKey="y"
              name={yCol?.label || 'Y'}
              stroke={axisColor}
              tick={{ fill: axisColor, fontSize: 11 }}
              tickFormatter={(v) => formatMetricValue(v, yCol, true)}
              width={64}
            />
            <ZAxis range={[56, 56]} />
            <Tooltip
              cursor={{ strokeDasharray: '3 3', stroke: axisColor }}
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const pt = payload[0]?.payload as { x: number; y: number; label: string } | undefined;
                if (!pt) return null;
                return (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg px-3.5 py-2.5 text-xs">
                    {pt.label && (
                      <div className="font-medium text-slate-900 dark:text-slate-100 pb-1 mb-1 border-b border-slate-100 dark:border-slate-800">
                        {pt.label}
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">{xCol?.label}</span>
                        <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {formatMetricValue(pt.x, xCol)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-500 dark:text-slate-400">{yCol?.label}</span>
                        <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {formatMetricValue(pt.y, yCol)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            {config.showLegend && scatterGroups.length > 1 && <Legend wrapperStyle={{ paddingTop: 12 }} />}
            {scatterGroups.map((group) => (
              <Scatter
                key={group.name}
                name={group.name}
                data={group.points}
                fill={group.color}
                fillOpacity={0.82}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (config.chartType === 'pie' || config.chartType === 'donut') {
    const metricKey = seriesKeys[0] || 'Count';
    const pieData = chartData
      .map((d) => ({
        name: d.name,
        value: Math.max(0, Number(d[metricKey] || 0)),
      }))
      .filter((d) => d.value > 0);

    const total = pieData.reduce((acc, d) => acc + d.value, 0);

    if (pieData.length === 0) {
      return (
        <div
          style={{ height }}
          className="flex items-center justify-center text-sm text-slate-500 dark:text-slate-400"
        >
          No positive values available for proportional breakdown.
        </div>
      );
    }

    return (
      <div style={{ width: '100%', height }} className="relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="48%"
              innerRadius={config.chartType === 'donut' ? '56%' : 0}
              outerRadius="78%"
              paddingAngle={pieData.length > 1 ? 2 : 0}
              stroke={darkMode ? '#0F172A' : '#FFFFFF'}
              strokeWidth={2}
              onClick={(entry) => {
                if (onSelectCategory && entry?.name) {
                  onSelectCategory(config.xColumn, String(entry.name));
                }
              }}
              className={onSelectCategory ? 'cursor-pointer' : undefined}
            >
              {pieData.map((entry, idx) => (
                <Cell key={`${entry.name}-${idx}`} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const item = payload[0];
                const val = Number(item.value || 0);
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                return (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg px-3.5 py-2.5 text-xs">
                    <div className="font-medium text-slate-900 dark:text-slate-100 mb-1">
                      {String(item.name)}
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-500 dark:text-slate-400">
                        {isCountMode ? 'Count' : primaryYCol?.label || metricKey}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                        {formatMetricValue(val, isCountMode ? undefined : primaryYCol)} ({pct}%)
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            {config.showLegend && (
              <Legend
                verticalAlign="bottom"
                height={36}
                iconType="square"
                iconSize={10}
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        {config.chartType === 'donut' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-8">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isCountMode ? 'Total rows' : `Total ${primaryYCol?.label || ''}`}
            </span>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {formatMetricValue(total, isCountMode ? undefined : primaryYCol, true)}
            </span>
          </div>
        )}
      </div>
    );
  }

  if (config.chartType === 'radar') {
    const radarData = chartData.slice(0, 12);
    return (
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData} cx="50%" cy="48%" outerRadius="72%">
            <PolarGrid stroke={gridColor} />
            <PolarAngleAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} />
            <PolarRadiusAxis
              tick={{ fill: axisColor, fontSize: 10 }}
              tickFormatter={(v) => formatMetricValue(v, isCountMode ? undefined : primaryYCol, true)}
            />
            <Tooltip
              content={<AnalyticalTooltip colMap={colMap} isCountMode={isCountMode} />}
            />
            {config.showLegend && <Legend iconType="square" iconSize={10} />}
            {seriesKeys.map((key, idx) => (
              <Radar
                key={key}
                name={colMap.get(key)?.label || key}
                dataKey={key}
                stroke={CHART_PALETTE[idx % CHART_PALETTE.length]}
                fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                fillOpacity={0.2}
                strokeWidth={2}
              />
            ))}
          </RadarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (config.chartType === 'horizontal-bar') {
    const hData = chartData.slice(0, 15);
    return (
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={hData}
            layout="vertical"
            margin={{ top: 8, right: 24, bottom: 8, left: 16 }}
          >
            {config.showGrid && (
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
            )}
            <XAxis
              type="number"
              stroke={axisColor}
              tick={{ fill: axisColor, fontSize: 11 }}
              tickFormatter={(v) => formatMetricValue(v, isCountMode ? undefined : primaryYCol, true)}
            />
            <YAxis
              type="category"
              dataKey="name"
              stroke={axisColor}
              tick={{ fill: axisColor, fontSize: 11 }}
              width={116}
            />
            <Tooltip
              cursor={{ fill: darkMode ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
              content={<AnalyticalTooltip colMap={colMap} isCountMode={isCountMode} />}
            />
            {config.showLegend && seriesKeys.length > 1 && <Legend iconType="square" iconSize={10} />}
            {seriesKeys.map((key, idx) => (
              <Bar
                key={key}
                dataKey={key}
                name={colMap.get(key)?.label || key}
                fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                radius={[0, 4, 4, 0]}
                maxBarSize={28}
                onClick={(entry) => {
                  if (onSelectCategory && entry?.name) {
                    onSelectCategory(config.xColumn, String(entry.name));
                  }
                }}
                className={onSelectCategory ? 'cursor-pointer' : undefined}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (config.chartType === 'line') {
    return (
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 12, right: 20, bottom: 8, left: 8 }}>
            {config.showGrid && (
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            )}
            <XAxis
              dataKey="name"
              stroke={axisColor}
              tick={{ fill: axisColor, fontSize: 11 }}
              tickMargin={8}
            />
            <YAxis
              stroke={axisColor}
              tick={{ fill: axisColor, fontSize: 11 }}
              tickFormatter={(v) => formatMetricValue(v, isCountMode ? undefined : primaryYCol, true)}
              width={64}
            />
            <Tooltip content={<AnalyticalTooltip colMap={colMap} isCountMode={isCountMode} />} />
            {config.showLegend && seriesKeys.length > 1 && <Legend iconType="plainline" />}
            {seriesKeys.map((key, idx) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                name={colMap.get(key)?.label || key}
                stroke={CHART_PALETTE[idx % CHART_PALETTE.length]}
                strokeWidth={2.25}
                dot={{ r: 3.5, strokeWidth: 1.5, fill: darkMode ? '#0F172A' : '#FFFFFF' }}
                activeDot={{ r: 5 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (config.chartType === 'area') {
    return (
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 12, right: 20, bottom: 8, left: 8 }}>
            <defs>
              {seriesKeys.map((key, idx) => {
                const color = CHART_PALETTE[idx % CHART_PALETTE.length];
                return (
                  <linearGradient key={key} id={`grad-${idx}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={color} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                  </linearGradient>
                );
              })}
            </defs>
            {config.showGrid && (
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            )}
            <XAxis
              dataKey="name"
              stroke={axisColor}
              tick={{ fill: axisColor, fontSize: 11 }}
              tickMargin={8}
            />
            <YAxis
              stroke={axisColor}
              tick={{ fill: axisColor, fontSize: 11 }}
              tickFormatter={(v) => formatMetricValue(v, isCountMode ? undefined : primaryYCol, true)}
              width={64}
            />
            <Tooltip content={<AnalyticalTooltip colMap={colMap} isCountMode={isCountMode} />} />
            {config.showLegend && seriesKeys.length > 1 && <Legend iconType="square" iconSize={10} />}
            {seriesKeys.map((key, idx) => (
              <Area
                key={key}
                type="monotone"
                dataKey={key}
                name={colMap.get(key)?.label || key}
                stroke={CHART_PALETTE[idx % CHART_PALETTE.length]}
                strokeWidth={2}
                fill={`url(#grad-${idx})`}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  }

  // Default: Bar, Stacked Bar, and Histogram
  const isStacked = config.chartType === 'stacked-bar';
  const isHistogram = config.chartType === 'histogram';

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 12, right: 20, bottom: 8, left: 8 }}
          barCategoryGap={isHistogram ? '4%' : '22%'}
        >
          {config.showGrid && (
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          )}
          <XAxis
            dataKey="name"
            stroke={axisColor}
            tick={{ fill: axisColor, fontSize: 11 }}
            tickMargin={8}
          />
          <YAxis
            stroke={axisColor}
            tick={{ fill: axisColor, fontSize: 11 }}
            tickFormatter={(v) =>
              isHistogram
                ? String(v)
                : formatMetricValue(v, isCountMode ? undefined : primaryYCol, true)
            }
            width={64}
          />
          <Tooltip
            cursor={{ fill: darkMode ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.04)' }}
            content={
              <AnalyticalTooltip colMap={colMap} isCountMode={isCountMode || isHistogram} />
            }
          />
          {config.showLegend && seriesKeys.length > 1 && <Legend iconType="square" iconSize={10} />}
          {seriesKeys.map((key, idx) => (
            <Bar
              key={key}
              dataKey={key}
              name={colMap.get(key)?.label || key}
              stackId={isStacked ? 'stack' : undefined}
              fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
              radius={isStacked && idx < seriesKeys.length - 1 ? [0, 0, 0, 0] : [4, 4, 0, 0]}
              maxBarSize={48}
              onClick={(entry) => {
                if (!isHistogram && onSelectCategory && entry?.name) {
                  onSelectCategory(config.xColumn, String(entry.name));
                }
              }}
              className={!isHistogram && onSelectCategory ? 'cursor-pointer' : undefined}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

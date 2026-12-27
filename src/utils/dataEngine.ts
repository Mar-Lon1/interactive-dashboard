import {
  ActiveFilters,
  AggregationType,
  ChartConfig,
  ColumnSchema,
  ColumnType,
  DataRow,
  Dataset,
  SortMode,
} from '../types/data';

// Curated high-contrast, color-blind-aware analytical palette
export const CHART_PALETTE = [
  '#2563EB', // Cobalt Blue (primary)
  '#0D9488', // Deep Teal
  '#D97706', // Warm Amber
  '#7C3AED', // Indigo Violet
  '#E11D48', // Crimson Rose
  '#0284C7', // Cerulean
  '#16A34A', // Emerald
  '#EA580C', // Burnt Orange
];

/**
 * Parse numeric string safely, handling currency symbols, commas, and percentage signs.
 */
export function parseNumericValue(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const str = String(raw).trim();
  if (!str || str === '-' || str.toLowerCase() === 'null' || str.toLowerCase() === 'n/a') {
    return null;
  }
  const cleaned = str.replace(/[$€£¥,\s%]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function isLikelyDate(val: string): boolean {
  const s = val.trim();
  if (s.length < 4 || /^\d+$/.test(s)) return false;
  // ISO dates, YYYY-MM, MM/DD/YYYY, Mon YYYY, Q1 2026
  if (/^\d{4}[-/]\d{1,2}([-/]\d{1,2})?/.test(s)) return true;
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(s)) return true;
  if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s,-]+\d{2,4}$/i.test(s)) {
    return true;
  }
  return false;
}

function computeMedian(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function inferSchema(rawRows: Record<string, unknown>[]): {
  columns: ColumnSchema[];
  rows: DataRow[];
} {
  if (rawRows.length === 0) {
    return { columns: [], rows: [] };
  }

  // Collect all unique keys preserving order
  const keySet = new Set<string>();
  for (const row of rawRows) {
    for (const key of Object.keys(row)) {
      const cleanKey = key.trim();
      if (cleanKey) keySet.add(cleanKey);
    }
  }
  const keys = Array.from(keySet);

  const columns: ColumnSchema[] = [];
  const columnMeta: Record<string, { type: ColumnType; currencySymbol?: string }> = {};

  for (const key of keys) {
    let nonEmpty = 0;
    let numericCount = 0;
    let currencyCount = 0;
    let percentCount = 0;
    let dateCount = 0;
    let detectedCurrency = '$';
    const uniqueValues = new Set<string>();
    const numericValues: number[] = [];

    for (const row of rawRows) {
      const rawVal = row[key];
      if (rawVal === null || rawVal === undefined || String(rawVal).trim() === '') {
        continue;
      }
      nonEmpty++;
      const str = String(rawVal).trim();
      uniqueValues.add(str);

      if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
        numericCount++;
        numericValues.push(rawVal);
      } else {
        if (/^[$€£¥]/.test(str) || /[$€£¥]$/.test(str)) {
          const parsed = parseNumericValue(str);
          if (parsed !== null) {
            numericCount++;
            currencyCount++;
            numericValues.push(parsed);
            const match = str.match(/[$€£¥]/);
            if (match) detectedCurrency = match[0];
            continue;
          }
        }
        if (str.endsWith('%')) {
          const parsed = parseNumericValue(str);
          if (parsed !== null) {
            numericCount++;
            percentCount++;
            numericValues.push(parsed);
            continue;
          }
        }
        const parsed = parseNumericValue(str);
        if (parsed !== null) {
          numericCount++;
          numericValues.push(parsed);
        } else if (isLikelyDate(str)) {
          dateCount++;
        }
      }
    }

    const nullCount = rawRows.length - nonEmpty;
    let type: ColumnType = 'text';

    if (nonEmpty > 0 && numericCount / nonEmpty >= 0.8) {
      if (currencyCount / numericCount >= 0.5) {
        type = 'currency';
      } else if (percentCount / numericCount >= 0.5) {
        type = 'percent';
      } else {
        type = 'number';
      }
    } else if (nonEmpty > 0 && dateCount / nonEmpty >= 0.7) {
      type = 'date';
    } else if (uniqueValues.size <= Math.max(24, Math.floor(rawRows.length * 0.45))) {
      type = 'category';
    } else {
      type = 'text';
    }

    // Heuristic: column name containing revenue/cost/price/profit/budget/sales/amount
    if (type === 'number' && /(revenue|price|cost|profit|budget|spend|salary|mrr|arr|usd|eur)/i.test(key)) {
      type = 'currency';
    }
    if (type === 'number' && /(rate|margin|pct|percent|ratio|share|growth|conversion)/i.test(key)) {
      // Only treat as percent if values look like percentages
      const maxVal = Math.max(...numericValues.map(Math.abs));
      if (maxVal <= 1000) {
        type = 'percent';
      }
    }

    columnMeta[key] = { type, currencySymbol: type === 'currency' ? detectedCurrency : undefined };

    const schema: ColumnSchema = {
      key,
      label: key.replace(/_/g, ' '),
      type,
      currencySymbol: type === 'currency' ? detectedCurrency : undefined,
      uniqueCount: uniqueValues.size,
      nullCount,
    };

    if (isNumericColumn(type) && numericValues.length > 0) {
      const sorted = [...numericValues].sort((a, b) => a - b);
      const sum = numericValues.reduce((acc, v) => acc + v, 0);
      schema.min = sorted[0];
      schema.max = sorted[sorted.length - 1];
      schema.sum = sum;
      schema.mean = sum / numericValues.length;
      schema.median = computeMedian(sorted);
    }

    columns.push(schema);
  }

  // Normalize rows so numeric columns hold numbers
  const rows: DataRow[] = rawRows.map((raw) => {
    const out: DataRow = {};
    for (const col of columns) {
      const val = raw[col.key];
      if (val === null || val === undefined || String(val).trim() === '') {
        out[col.key] = null;
      } else if (isNumericColumn(col.type)) {
        out[col.key] = parseNumericValue(val);
      } else {
        out[col.key] = String(val).trim();
      }
    }
    return out;
  });

  return { columns, rows };
}

export function isNumericColumn(type: ColumnType): boolean {
  return type === 'number' || type === 'currency' || type === 'percent';
}

export function getNumericColumns(columns: ColumnSchema[]): ColumnSchema[] {
  return columns.filter((c) => isNumericColumn(c.type));
}

export function getDimensionColumns(columns: ColumnSchema[]): ColumnSchema[] {
  return columns.filter((c) => !isNumericColumn(c.type));
}

/**
 * Format a numeric value cleanly according to its column schema.
 */
export function formatMetricValue(
  value: number | null | undefined,
  col?: ColumnSchema,
  compact = false
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';

  const abs = Math.abs(value);
  const symbol = col?.currencySymbol || '$';

  if (col?.type === 'percent') {
    const decimals = abs < 10 ? 2 : 1;
    return `${value.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    })}%`;
  }

  if (compact) {
    const formatted = new Intl.NumberFormat(undefined, {
      notation: abs >= 10000 ? 'compact' : 'standard',
      maximumFractionDigits: abs >= 10000 ? 1 : abs < 10 ? 2 : 0,
    }).format(value);
    return col?.type === 'currency' ? `${symbol}${formatted}` : formatted;
  }

  const decimals = Number.isInteger(value) ? 0 : abs < 10 ? 2 : 1;
  const formatted = value.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
  return col?.type === 'currency' ? `${symbol}${formatted}` : formatted;
}

/**
 * RFC-4180 aware delimited text parser (auto-detects comma, tab, or semicolon).
 */
export function parseDelimitedText(text: string): Record<string, unknown>[] {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Input is empty. Paste CSV, TSV, or JSON data to import.');

  // Detect delimiter from first line
  const firstLine = trimmed.split(/\r?\n/)[0] || '';
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;

  let delimiter = ',';
  if (tabCount > commaCount && tabCount >= semiCount) {
    delimiter = '\t';
  } else if (semiCount > commaCount && semiCount > tabCount) {
    delimiter = ';';
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    const next = trimmed[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\r' && next === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }
  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell !== '')) {
    rows.push(currentRow);
  }

  if (rows.length < 2) {
    throw new Error('Provide at least a header row and one data row.');
  }

  const headers = rows[0].map((h, idx) => h || `Column_${idx + 1}`);
  const objects: Record<string, unknown>[] = [];

  for (let r = 1; r < rows.length; r++) {
    const line = rows[r];
    if (line.every((c) => c === '')) continue;
    const obj: Record<string, unknown> = {};
    headers.forEach((header, idx) => {
      obj[header] = line[idx] ?? '';
    });
    objects.push(obj);
  }

  if (objects.length === 0) {
    throw new Error('No data rows found beneath the header row.');
  }
  return objects;
}

/**
 * Parse raw user text — automatically handles JSON or CSV/TSV.
 */
export function parseRawInput(text: string): Record<string, unknown>[] {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('Please paste CSV, TSV, or JSON data first.');
  }

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) throw new Error('JSON array is empty.');
        if (typeof parsed[0] === 'object' && parsed[0] !== null) {
          return parsed as Record<string, unknown>[];
        }
        // Primitive array -> convert to index/value rows
        return parsed.map((val, i) => ({ Index: i + 1, Value: val }));
      }
      if (typeof parsed === 'object' && parsed !== null) {
        // Look for first array property (e.g. { data: [...] } or { records: [...] })
        const arrayEntry = Object.values(parsed).find(
          (v) => Array.isArray(v) && v.length > 0 && typeof v[0] === 'object'
        );
        if (arrayEntry) {
          return arrayEntry as Record<string, unknown>[];
        }
        // Key-value map -> convert to Category / Value rows
        return Object.entries(parsed).map(([k, v]) => ({
          Category: k,
          Value: typeof v === 'object' ? JSON.stringify(v) : v,
        }));
      }
    } catch (err) {
      if (err instanceof SyntaxError) {
        throw new Error(`Invalid JSON syntax: ${err.message}`);
      }
      throw err;
    }
  }

  return parseDelimitedText(trimmed);
}

export function buildDatasetFromRaw(
  name: string,
  description: string,
  rawRows: Record<string, unknown>[],
  isSample = false,
  existingId?: string
): Dataset {
  const { columns, rows } = inferSchema(rawRows);
  return {
    id: existingId || `ds-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Untitled Dataset',
    description: description.trim() || `${rows.length} rows across ${columns.length} columns`,
    isSample,
    createdAt: new Date().toISOString(),
    columns,
    rows,
  };
}

export function filterRows(rows: DataRow[], filters: ActiveFilters): DataRow[] {
  const query = filters.search.trim().toLowerCase();
  const activeCatEntries = Object.entries(filters.categoryFilters).filter(
    ([, selected]) => selected.length > 0
  );

  if (!query && activeCatEntries.length === 0) return rows;

  return rows.filter((row) => {
    for (const [colKey, allowedValues] of activeCatEntries) {
      const cell = row[colKey];
      const str = cell === null || cell === undefined ? '' : String(cell);
      if (!allowedValues.includes(str)) return false;
    }

    if (query) {
      const matches = Object.values(row).some(
        (val) => val !== null && val !== undefined && String(val).toLowerCase().includes(query)
      );
      if (!matches) return false;
    }

    return true;
  });
}

function aggregateNumbers(values: number[], agg: AggregationType): number {
  if (values.length === 0) return 0;
  switch (agg) {
    case 'sum':
      return values.reduce((a, b) => a + b, 0);
    case 'avg':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'count':
      return values.length;
    case 'min':
      return Math.min(...values);
    case 'max':
      return Math.max(...values);
    case 'median': {
      const sorted = [...values].sort((a, b) => a - b);
      return computeMedian(sorted);
    }
  }
}

export interface AggregatedPoint {
  name: string;
  [metricKey: string]: string | number;
}

export function aggregateChartData(
  rows: DataRow[],
  xColumn: string,
  yColumns: string[],
  aggregation: AggregationType,
  sortMode: SortMode,
  topN = 0
): AggregatedPoint[] {
  if (!xColumn || rows.length === 0) return [];

  const groups = new Map<string, DataRow[]>();
  const order: string[] = [];

  for (const row of rows) {
    const rawKey = row[xColumn];
    const key = rawKey === null || rawKey === undefined || rawKey === '' ? '(Blank)' : String(rawKey);
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)!.push(row);
  }

  let result: AggregatedPoint[] = order.map((groupKey) => {
    const groupRows = groups.get(groupKey)!;
    const point: AggregatedPoint = { name: groupKey };

    if (yColumns.length === 0) {
      point.Count = groupRows.length;
    } else {
      for (const yCol of yColumns) {
        if (aggregation === 'count') {
          point[yCol] = groupRows.filter((r) => r[yCol] !== null && r[yCol] !== undefined).length;
        } else {
          const nums = groupRows
            .map((r) => parseNumericValue(r[yCol]))
            .filter((v): v is number => v !== null);
          const aggVal = aggregateNumbers(nums, aggregation);
          point[yCol] = Math.round(aggVal * 100) / 100;
        }
      }
    }

    return point;
  });

  const primaryMetric = yColumns[0] || 'Count';

  if (sortMode === 'value-desc') {
    result.sort((a, b) => Number(b[primaryMetric] || 0) - Number(a[primaryMetric] || 0));
  } else if (sortMode === 'value-asc') {
    result.sort((a, b) => Number(a[primaryMetric] || 0) - Number(b[primaryMetric] || 0));
  } else if (sortMode === 'label-asc') {
    result.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortMode === 'label-desc') {
    result.sort((a, b) => b.name.localeCompare(a.name));
  }

  if (topN > 0 && result.length > topN) {
    result = result.slice(0, topN);
  }

  return result;
}

/**
 * Pivot aggregation for stacked/grouped multi-series by a second dimension column.
 */
export function aggregatePivotedData(
  rows: DataRow[],
  xColumn: string,
  groupByColumn: string,
  yColumn: string,
  aggregation: AggregationType,
  sortMode: SortMode,
  topN = 0
): { data: AggregatedPoint[]; seriesKeys: string[] } {
  if (!xColumn || !groupByColumn || rows.length === 0) {
    return { data: [], seriesKeys: [] };
  }

  const seriesTotals = new Map<string, number>();
  const xMap = new Map<string, Map<string, number[]>>();
  const xOrder: string[] = [];

  for (const row of rows) {
    const xKey = row[xColumn] == null || row[xColumn] === '' ? '(Blank)' : String(row[xColumn]);
    const gKey =
      row[groupByColumn] == null || row[groupByColumn] === '' ? '(Blank)' : String(row[groupByColumn]);
    const val = yColumn ? parseNumericValue(row[yColumn]) : 1;

    if (!xMap.has(xKey)) {
      xMap.set(xKey, new Map());
      xOrder.push(xKey);
    }
    const gMap = xMap.get(xKey)!;
    if (!gMap.has(gKey)) gMap.set(gKey, []);
    if (val !== null) {
      gMap.get(gKey)!.push(val);
      seriesTotals.set(gKey, (seriesTotals.get(gKey) || 0) + val);
    }
  }

  // Cap series keys to top 8 so chart stays legible
  const seriesKeys = Array.from(seriesTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k]) => k);

  let data: AggregatedPoint[] = xOrder.map((xKey) => {
    const gMap = xMap.get(xKey)!;
    const point: AggregatedPoint = { name: xKey };
    for (const sKey of seriesKeys) {
      const vals = gMap.get(sKey) || [];
      point[sKey] =
        vals.length > 0 ? Math.round(aggregateNumbers(vals, aggregation) * 100) / 100 : 0;
    }
    return point;
  });

  if (sortMode === 'value-desc' || sortMode === 'value-asc') {
    const sumRow = (p: AggregatedPoint) =>
      seriesKeys.reduce((acc, k) => acc + Number(p[k] || 0), 0);
    data.sort((a, b) => (sortMode === 'value-desc' ? sumRow(b) - sumRow(a) : sumRow(a) - sumRow(b)));
  } else if (sortMode === 'label-asc') {
    data.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortMode === 'label-desc') {
    data.sort((a, b) => b.name.localeCompare(a.name));
  }

  if (topN > 0 && data.length > topN) {
    data = data.slice(0, topN);
  }

  return { data, seriesKeys };
}

/**
 * Build histogram bins for a single numeric column.
 */
export function buildHistogramBins(rows: DataRow[], columnKey: string, binCount = 10): AggregatedPoint[] {
  const values = rows
    .map((r) => parseNumericValue(r[columnKey]))
    .filter((v): v is number => v !== null);
  if (values.length === 0) return [];

  const min = Math.min(...values);
  const max = Math.max(...values);

  if (min === max) {
    return [{ name: String(min), Frequency: values.length }];
  }

  const effectiveBins = Math.min(binCount, Math.max(4, Math.ceil(Math.sqrt(values.length))));
  const step = (max - min) / effectiveBins;
  const counts = new Array<number>(effectiveBins).fill(0);

  for (const val of values) {
    const idx = Math.min(effectiveBins - 1, Math.floor((val - min) / step));
    counts[idx]++;
  }

  return counts.map((count, i) => {
    const start = min + i * step;
    const end = start + step;
    const fmt = (n: number) =>
      Math.abs(n) >= 1000
        ? new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
        : Number.isInteger(n)
          ? String(n)
          : n.toFixed(1);
    return {
      name: `${fmt(start)}–${fmt(end)}`,
      Frequency: count,
    };
  });
}

/**
 * Compute Pearson correlation coefficient between two numeric columns.
 */
export function computeCorrelation(rows: DataRow[], colA: string, colB: string): number | null {
  const pairs: [number, number][] = [];
  for (const r of rows) {
    const a = parseNumericValue(r[colA]);
    const b = parseNumericValue(r[colB]);
    if (a !== null && b !== null) pairs.push([a, b]);
  }
  if (pairs.length < 3) return null;

  const n = pairs.length;
  let sumA = 0;
  let sumB = 0;
  for (const [a, b] of pairs) {
    sumA += a;
    sumB += b;
  }
  const meanA = sumA / n;
  const meanB = sumB / n;

  let num = 0;
  let denA = 0;
  let denB = 0;
  for (const [a, b] of pairs) {
    const da = a - meanA;
    const db = b - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const denom = Math.sqrt(denA * denB);
  if (denom === 0) return 0;
  return num / denom;
}

/**
 * Pick sensible default chart configuration for any newly loaded dataset.
 */
export function createDefaultChartConfig(dataset: Dataset): ChartConfig {
  const dims = getDimensionColumns(dataset.columns);
  const nums = getNumericColumns(dataset.columns);

  const dateCol = dims.find((d) => d.type === 'date');
  const catCol = dims.find((d) => d.type === 'category') || dims[0];
  const xColumn = dateCol?.key || catCol?.key || dataset.columns[0]?.key || '';
  const yColumns = nums.slice(0, 2).map((n) => n.key);

  return {
    chartType: dateCol ? 'area' : 'bar',
    xColumn,
    yColumns: yColumns.length > 0 ? yColumns : [],
    aggregation: 'sum',
    sortMode: dateCol ? 'default' : 'value-desc',
    showGrid: true,
    showLegend: true,
    topN: 0,
  };
}

export function exportRowsToCSV(dataset: Dataset, rows: DataRow[]): string {
  const headers = dataset.columns.map((c) => c.key);
  const escape = (val: string | number | null | undefined) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.map(escape).join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ];
  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

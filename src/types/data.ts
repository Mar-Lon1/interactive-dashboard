export type ColumnType = 'number' | 'currency' | 'percent' | 'date' | 'category' | 'text';

export interface ColumnSchema {
  key: string;
  label: string;
  type: ColumnType;
  currencySymbol?: string;
  uniqueCount: number;
  nullCount: number;
  min?: number;
  max?: number;
  sum?: number;
  mean?: number;
  median?: number;
}

export type DataRow = Record<string, string | number | null>;

export interface Dataset {
  id: string;
  name: string;
  description: string;
  isSample?: boolean;
  createdAt: string;
  columns: ColumnSchema[];
  rows: DataRow[];
}

export type ChartType =
  | 'bar'
  | 'horizontal-bar'
  | 'stacked-bar'
  | 'line'
  | 'area'
  | 'donut'
  | 'pie'
  | 'scatter'
  | 'radar'
  | 'histogram';

export type AggregationType = 'sum' | 'avg' | 'count' | 'min' | 'max' | 'median';

export type SortMode = 'default' | 'value-desc' | 'value-asc' | 'label-asc' | 'label-desc';

export interface ChartConfig {
  chartType: ChartType;
  xColumn: string;
  yColumns: string[];
  aggregation: AggregationType;
  sortMode: SortMode;
  groupByColumn?: string;
  showGrid: boolean;
  showLegend: boolean;
  topN: number; // 0 = all
}

export interface ActiveFilters {
  search: string;
  categoryFilters: Record<string, string[]>;
}

export type WorkspaceView = 'overview' | 'studio' | 'compare' | 'table';

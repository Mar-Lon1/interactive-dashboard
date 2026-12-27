import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Database,
  Download,
  GitCompare,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Sun,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChartStudioView } from './components/ChartStudioView';
import { CompareView } from './components/CompareView';
import { DataTableView } from './components/DataTableView';
import { FilterBar } from './components/FilterBar';
import { ImportDataModal } from './components/ImportDataModal';
import { OverviewView } from './components/OverviewView';
import { INITIAL_SAMPLE_DATASETS } from './data/sampleDatasets';
import { ActiveFilters, ChartConfig, DataRow, Dataset, WorkspaceView } from './types/data';
import {
  createDefaultChartConfig,
  downloadTextFile,
  exportRowsToCSV,
  filterRows,
  inferSchema,
} from './utils/dataEngine';

const STORAGE_KEY_DATASETS = 'vantage_saved_datasets_v1';
const STORAGE_KEY_THEME = 'vantage_theme_v1';

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'studio', label: 'Chart Studio', icon: BarChart3 },
  { id: 'compare', label: 'Compare & Correlate', icon: GitCompare },
  { id: 'table', label: 'Data Table', icon: Table2 },
];

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      return saved === 'dark';
    } catch {
      return false;
    }
  });

  const [datasets, setDatasets] = useState<Dataset[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_DATASETS);
      if (raw) {
        const parsed = JSON.parse(raw) as Dataset[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_SAMPLE_DATASETS;
  });

  const [activeDatasetId, setActiveDatasetId] = useState<string>(() => datasets[0]?.id || '');
  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [filters, setFilters] = useState<ActiveFilters>({ search: '', categoryFilters: {} });
  const [studioConfig, setStudioConfig] = useState<ChartConfig>(() =>
    createDefaultChartConfig(datasets[0] || INITIAL_SAMPLE_DATASETS[0])
  );
  const [importOpen, setImportOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Persist datasets to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DATASETS, JSON.stringify(datasets));
    } catch {
      // ignore quota errors
    }
  }, [datasets]);

  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === activeDatasetId) || datasets[0] || INITIAL_SAMPLE_DATASETS[0],
    [datasets, activeDatasetId]
  );

  // Reset filters & default studio config when switching datasets
  const handleSelectDataset = (id: string) => {
    const target = datasets.find((d) => d.id === id);
    if (!target) return;
    setActiveDatasetId(target.id);
    setFilters({ search: '', categoryFilters: {} });
    setStudioConfig(createDefaultChartConfig(target));
    setMobileMenuOpen(false);
  };

  const handleImportDataset = (newDataset: Dataset) => {
    setDatasets((prev) => [newDataset, ...prev]);
    setActiveDatasetId(newDataset.id);
    setFilters({ search: '', categoryFilters: {} });
    setStudioConfig(createDefaultChartConfig(newDataset));
    setActiveView('overview');
  };

  const handleDeleteDataset = (id: string) => {
    setDatasets((prev) => {
      const remaining = prev.filter((d) => d.id !== id);
      const nextList = remaining.length > 0 ? remaining : INITIAL_SAMPLE_DATASETS;
      if (id === activeDatasetId) {
        setActiveDatasetId(nextList[0].id);
        setFilters({ search: '', categoryFilters: {} });
        setStudioConfig(createDefaultChartConfig(nextList[0]));
      }
      return nextList;
    });
  };

  const handleUpdateRows = (nextRows: DataRow[]) => {
    const { columns, rows } = inferSchema(nextRows as Record<string, unknown>[]);
    setDatasets((prev) =>
      prev.map((ds) =>
        ds.id === activeDataset.id
          ? {
              ...ds,
              columns: columns.length > 0 ? columns : ds.columns,
              rows,
            }
          : ds
      )
    );
  };

  const filteredRows = useMemo(
    () => filterRows(activeDataset.rows, filters),
    [activeDataset.rows, filters]
  );

  const handleCrossFilter = (colKey: string, value: string) => {
    setFilters((prev) => {
      const current = prev.categoryFilters[colKey] || [];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [value];
      return {
        ...prev,
        categoryFilters: {
          ...prev.categoryFilters,
          [colKey]: next,
        },
      };
    });
  };

  const handleOpenStudioWithConfig = (cfg: ChartConfig) => {
    setStudioConfig(cfg);
    setActiveView('studio');
  };

  const handleExportActiveCSV = () => {
    const csv = exportRowsToCSV(activeDataset, filteredRows);
    const slug = activeDataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${slug}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const activeViewLabel = NAV_ITEMS.find((i) => i.id === activeView)?.label || 'Overview';

  const SidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Wordmark */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          Vantage
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Views */}
      <nav aria-label="Workspace views" className="px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Datasets List */}
      <div className="flex-1 overflow-y-auto px-3 py-3 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between px-3 mb-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Datasets</span>
          <button
            type="button"
            onClick={() => {
              setImportOpen(true);
              setMobileMenuOpen(false);
            }}
            aria-label="Add dataset"
            className="p-1 rounded-md text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1">
          {datasets.map((ds) => {
            const active = ds.id === activeDataset.id;
            return (
              <div
                key={ds.id}
                className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectDataset(ds.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Database className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    <span className="text-xs font-medium truncate">{ds.name}</span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 pl-5 mt-0.5">
                    {ds.rows.length} rows · {ds.columns.length} cols
                  </div>
                </button>
                {datasets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteDataset(ds.id)}
                    aria-label={`Remove ${ds.name}`}
                    className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Sidebar Bottom Controls */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            setImportOpen(true);
            setMobileMenuOpen(false);
          }}
          className="flex-1 h-9 px-3 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import Data</span>
        </button>
        <button
          type="button"
          onClick={() => setDarkMode((d) => !d)}
          aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header className="h-14 px-4 sm:px-6 lg:px-8 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                {activeViewLabel}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeDataset.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportActiveCSV}
              className="h-9 px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg hidden sm:flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="h-9 px-3.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Data</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-10 max-w-[1440px] w-full mx-auto">
          {/* Live Global Filter Bar */}
          <FilterBar
            dataset={activeDataset}
            filteredCount={filteredRows.length}
            filters={filters}
            onChangeFilters={setFilters}
          />

          <div className="pt-6">
            {activeView === 'overview' && (
              <OverviewView
                dataset={activeDataset}
                filteredRows={filteredRows}
                darkMode={darkMode}
                onOpenImport={() => setImportOpen(true)}
                onOpenStudioWithConfig={handleOpenStudioWithConfig}
                onCrossFilter={handleCrossFilter}
              />
            )}

            {activeView === 'studio' && (
              <ChartStudioView
                dataset={activeDataset}
                filteredRows={filteredRows}
                config={studioConfig}
                onChangeConfig={setStudioConfig}
                darkMode={darkMode}
                onCrossFilter={handleCrossFilter}
              />
            )}

            {activeView === 'compare' && (
              <CompareView
                dataset={activeDataset}
                filteredRows={filteredRows}
                darkMode={darkMode}
                onCrossFilter={handleCrossFilter}
              />
            )}

            {activeView === 'table' && (
              <DataTableView
                dataset={activeDataset}
                filteredRows={filteredRows}
                onUpdateRows={handleUpdateRows}
              />
            )}
          </div>
        </main>
      </div>

      {/* Data Import Modal */}
      <ImportDataModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImportDataset={handleImportDataset}
      />
    </div>
  );
}

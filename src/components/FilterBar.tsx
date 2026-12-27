import React, { useMemo, useState } from 'react';
import { ChevronDown, RotateCcw, Search, X } from 'lucide-react';
import { ActiveFilters, Dataset } from '../types/data';

interface FilterBarProps {
  dataset: Dataset;
  filteredCount: number;
  filters: ActiveFilters;
  onChangeFilters: (next: ActiveFilters) => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  dataset,
  filteredCount,
  filters,
  onChangeFilters,
}) => {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  // Pick up to 4 low-cardinality categorical/date columns for quick filtering
  const filterableColumns = useMemo(() => {
    return dataset.columns
      .filter((c) => (c.type === 'category' || c.type === 'date') && c.uniqueCount >= 2 && c.uniqueCount <= 24)
      .slice(0, 4);
  }, [dataset.columns]);

  const columnValues = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const col of filterableColumns) {
      const set = new Set<string>();
      for (const row of dataset.rows) {
        const val = row[col.key];
        if (val !== null && val !== undefined && String(val).trim() !== '') {
          set.add(String(val));
        }
      }
      map[col.key] = Array.from(set);
    }
    return map;
  }, [dataset.rows, filterableColumns]);

  const activeFilterCount =
    (filters.search.trim() ? 1 : 0) +
    Object.values(filters.categoryFilters).reduce((acc, arr) => acc + (arr.length > 0 ? 1 : 0), 0);

  const toggleCategoryValue = (colKey: string, val: string) => {
    const current = filters.categoryFilters[colKey] || [];
    const next = current.includes(val)
      ? current.filter((v) => v !== val)
      : [...current, val];
    onChangeFilters({
      ...filters,
      categoryFilters: {
        ...filters.categoryFilters,
        [colKey]: next,
      },
    });
  };

  const resetAll = () => {
    setOpenDropdown(null);
    onChangeFilters({ search: '', categoryFilters: {} });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-slate-200 dark:border-slate-800">
      <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
        {/* Search box */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            placeholder="Filter records..."
            className="w-full h-9 pl-9 pr-8 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 transition-colors"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, search: '' })}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dimension Filter Dropdowns */}
        {filterableColumns.map((col) => {
          const selected = filters.categoryFilters[col.key] || [];
          const isOpen = openDropdown === col.key;
          const options = columnValues[col.key] || [];

          return (
            <div key={col.key} className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(isOpen ? null : col.key)}
                className={`h-9 px-3 text-xs font-medium rounded-lg border flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  selected.length > 0
                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span>{col.label}</span>
                {selected.length > 0 && (
                  <span className="font-mono tabular-nums">({selected.length})</span>
                )}
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {isOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setOpenDropdown(null)}
                  />
                  <div className="absolute left-0 mt-1.5 w-56 max-h-64 overflow-y-auto z-30 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg p-1.5">
                    <div className="flex items-center justify-between px-2 py-1.5 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <span>Filter by {col.label}</span>
                      {selected.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeFilters({
                              ...filters,
                              categoryFilters: { ...filters.categoryFilters, [col.key]: [] },
                            })
                          }
                          className="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    {options.map((opt) => {
                      const checked = selected.includes(opt);
                      return (
                        <label
                          key={opt}
                          className="flex items-center gap-2.5 px-2 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCategoryValue(col.key, opt)}
                            className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600"
                          />
                          <span className="truncate">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          );
        })}

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetAll}
            className="h-9 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {/* Quiet unboxed row counter */}
      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
        {filteredCount.toLocaleString()} / {dataset.rows.length.toLocaleString()} rows
      </div>
    </div>
  );
};

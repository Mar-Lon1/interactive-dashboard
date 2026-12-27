import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Plus, Trash2 } from 'lucide-react';
import { DataRow, Dataset } from '../types/data';
import {
  downloadTextFile,
  exportRowsToCSV,
  formatMetricValue,
  isNumericColumn,
  parseNumericValue,
} from '../utils/dataEngine';

interface DataTableViewProps {
  dataset: Dataset;
  filteredRows: DataRow[];
  onUpdateRows: (nextRows: DataRow[]) => void;
}

const PAGE_SIZE = 50;

export const DataTableView: React.FC<DataTableViewProps> = ({
  dataset,
  filteredRows,
  onUpdateRows,
}) => {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [editingCell, setEditingCell] = useState<{ rowRef: DataRow; colKey: string } | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const handleToggleSort = (colKey: string) => {
    if (sortKey !== colKey) {
      setSortKey(colKey);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
    }
    setPage(0);
  };

  const sortedRows = useMemo(() => {
    if (!sortKey) return filteredRows;
    const col = dataset.columns.find((c) => c.key === sortKey);
    const numeric = col ? isNumericColumn(col.type) : false;

    return [...filteredRows].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;

      if (numeric) {
        const na = parseNumericValue(av) ?? 0;
        const nb = parseNumericValue(bv) ?? 0;
        return sortDir === 'asc' ? na - nb : nb - na;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [filteredRows, sortKey, sortDir, dataset.columns]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleRows = sortedRows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const startEditing = (rowRef: DataRow, colKey: string) => {
    setEditingCell({ rowRef, colKey });
    const raw = rowRef[colKey];
    setEditDraft(raw === null || raw === undefined ? '' : String(raw));
  };

  const commitEdit = () => {
    if (!editingCell) return;
    const { rowRef, colKey } = editingCell;
    const col = dataset.columns.find((c) => c.key === colKey);
    const trimmed = editDraft.trim();

    let nextValue: string | number | null = trimmed === '' ? null : trimmed;
    if (col && isNumericColumn(col.type) && trimmed !== '') {
      const parsed = parseNumericValue(trimmed);
      if (parsed !== null) nextValue = parsed;
    }

    const updated = dataset.rows.map((r) => (r === rowRef ? { ...r, [colKey]: nextValue } : r));
    onUpdateRows(updated);
    setEditingCell(null);
  };

  const handleAddRow = () => {
    const newRow: DataRow = {};
    for (const col of dataset.columns) {
      newRow[col.key] = isNumericColumn(col.type) ? 0 : '';
    }
    onUpdateRows([newRow, ...dataset.rows]);
    setPage(0);
  };

  const handleDeleteRow = (rowRef: DataRow) => {
    onUpdateRows(dataset.rows.filter((r) => r !== rowRef));
  };

  const handleExportCSV = () => {
    const csv = exportRowsToCSV(dataset, sortedRows);
    const slug = dataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${slug}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleExportJSON = () => {
    const json = JSON.stringify(sortedRows, null, 2);
    const slug = dataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${slug}.json`, json, 'application/json;charset=utf-8');
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Table Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Data Records
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Click any cell to edit values live · Click column headers to sort
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddRow}
            className="h-8 px-3 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-8 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            className="h-8 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* Responsive Table Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <th className="w-10 px-3 py-2.5 text-right font-mono text-[11px] font-medium text-slate-400">
                #
              </th>
              {dataset.columns.map((col) => {
                const numeric = isNumericColumn(col.type);
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    className={`px-3.5 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap ${
                      numeric ? 'text-right' : 'text-left'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleSort(col.key)}
                      className={`inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer ${
                        numeric ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      <span className="text-[10px] font-mono text-slate-400 font-normal">
                        {col.type}
                      </span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        ) : (
                          <ArrowDown className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-35" />
                      )}
                    </button>
                  </th>
                );
              })}
              <th className="w-10 px-2 py-2.5" aria-label="Row actions" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={dataset.columns.length + 2}
                  className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  No rows match the current filter criteria.
                </td>
              </tr>
            ) : (
              visibleRows.map((row, idx) => (
                <tr
                  key={safePage * PAGE_SIZE + idx}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group"
                >
                  <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-slate-400">
                    {safePage * PAGE_SIZE + idx + 1}
                  </td>
                  {dataset.columns.map((col) => {
                    const numeric = isNumericColumn(col.type);
                    const isEditing =
                      editingCell?.rowRef === row && editingCell?.colKey === col.key;
                    const rawVal = row[col.key];

                    return (
                      <td
                        key={col.key}
                        onClick={() => !isEditing && startEditing(row, col.key)}
                        className={`px-3.5 py-2 text-xs h-10 cursor-text ${
                          numeric
                            ? 'text-right font-mono tabular-nums text-slate-900 dark:text-slate-100'
                            : 'text-left text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onBlur={commitEdit}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit();
                              if (e.key === 'Escape') setEditingCell(null);
                            }}
                            className={`w-full min-w-[72px] h-7 px-2 text-xs bg-white dark:bg-slate-950 border border-blue-600 rounded focus:outline-none ${
                              numeric ? 'text-right font-mono' : 'text-left'
                            }`}
                          />
                        ) : numeric ? (
                          formatMetricValue(parseNumericValue(rawVal), col)
                        ) : rawVal === null || rawVal === undefined || rawVal === '' ? (
                          <span className="text-slate-300 dark:text-slate-600">—</span>
                        ) : (
                          <span className="block truncate max-w-[240px]" title={String(rawVal)}>
                            {String(rawVal)}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row)}
                      aria-label="Delete row"
                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {/* Summary Footer */}
          {sortedRows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 text-xs">
                <td className="px-3 py-2.5 text-right font-mono text-[11px] text-slate-400">Σ</td>
                {dataset.columns.map((col) => {
                  const numeric = isNumericColumn(col.type);
                  if (!numeric) {
                    const unique = new Set(
                      sortedRows.map((r) => r[col.key]).filter((v) => v !== null && v !== '')
                    ).size;
                    return (
                      <td
                        key={col.key}
                        className="px-3.5 py-2.5 text-left text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums"
                      >
                        {unique} unique
                      </td>
                    );
                  }
                  const vals = sortedRows
                    .map((r) => parseNumericValue(r[col.key]))
                    .filter((v): v is number => v !== null);
                  const sum = vals.reduce((a, b) => a + b, 0);
                  const avg = vals.length > 0 ? sum / vals.length : 0;
                  return (
                    <td
                      key={col.key}
                      className="px-3.5 py-2.5 text-right font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300 font-medium"
                    >
                      {col.type === 'percent'
                        ? `Avg ${formatMetricValue(avg, col)}`
                        : formatMetricValue(sum, col, Math.abs(sum) >= 1_000_000)}
                    </td>
                  );
                })}
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            Showing {safePage * PAGE_SIZE + 1}–
            {Math.min((safePage + 1) * PAGE_SIZE, sortedRows.length)} of {sortedRows.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Previous
            </button>
            <span className="font-mono tabular-nums">
              {safePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

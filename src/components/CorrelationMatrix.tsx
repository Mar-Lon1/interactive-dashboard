import React, { useMemo } from 'react';
import { DataRow, Dataset } from '../types/data';
import { computeCorrelation, getNumericColumns } from '../utils/dataEngine';

interface CorrelationMatrixProps {
  dataset: Dataset;
  rows: DataRow[];
  selectedPair: [string, string] | null;
  onSelectPair: (colA: string, colB: string) => void;
}

function getCorrelationStyle(r: number | null, isDiagonal: boolean): string {
  if (isDiagonal) {
    return 'bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400';
  }
  if (r === null) {
    return 'bg-slate-50 dark:bg-slate-900 text-slate-400 dark:text-slate-600';
  }
  const abs = Math.abs(r);
  if (r > 0) {
    if (abs >= 0.75) return 'bg-blue-600 text-white';
    if (abs >= 0.45) return 'bg-blue-500/20 dark:bg-blue-500/30 text-blue-900 dark:text-blue-200';
    if (abs >= 0.2) return 'bg-blue-500/10 dark:bg-blue-500/15 text-blue-800 dark:text-blue-300';
    return 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400';
  } else {
    if (abs >= 0.75) return 'bg-rose-600 text-white';
    if (abs >= 0.45) return 'bg-rose-500/20 dark:bg-rose-500/30 text-rose-900 dark:text-rose-200';
    if (abs >= 0.2) return 'bg-rose-500/10 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300';
    return 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400';
  }
}

export const CorrelationMatrix: React.FC<CorrelationMatrixProps> = ({
  dataset,
  rows,
  selectedPair,
  onSelectPair,
}) => {
  const numericCols = useMemo(() => getNumericColumns(dataset.columns).slice(0, 8), [dataset.columns]);

  const matrix = useMemo(() => {
    return numericCols.map((rowCol) =>
      numericCols.map((colCol) => {
        if (rowCol.key === colCol.key) return 1;
        return computeCorrelation(rows, rowCol.key, colCol.key);
      })
    );
  }, [numericCols, rows]);

  if (numericCols.length < 2) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Import a dataset with at least two numeric columns to compute correlations.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="p-2 text-left font-medium text-slate-500 dark:text-slate-400 w-32">
                Metric
              </th>
              {numericCols.map((col) => (
                <th
                  key={col.key}
                  className="p-2 text-center font-medium text-slate-600 dark:text-slate-300 truncate max-w-[110px]"
                  title={col.label}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {numericCols.map((rowCol, rIdx) => (
              <tr key={rowCol.key} className="border-t border-slate-100 dark:border-slate-800">
                <td
                  className="p-2 font-medium text-slate-700 dark:text-slate-300 truncate max-w-[140px]"
                  title={rowCol.label}
                >
                  {rowCol.label}
                </td>
                {numericCols.map((colCol, cIdx) => {
                  const r = matrix[rIdx][cIdx];
                  const isDiagonal = rIdx === cIdx;
                  const isSelected =
                    selectedPair &&
                    ((selectedPair[0] === rowCol.key && selectedPair[1] === colCol.key) ||
                      (selectedPair[1] === rowCol.key && selectedPair[0] === colCol.key));

                  return (
                    <td key={colCol.key} className="p-1">
                      <button
                        type="button"
                        disabled={isDiagonal}
                        onClick={() => onSelectPair(rowCol.key, colCol.key)}
                        className={`w-full h-11 rounded-md font-mono tabular-nums font-medium transition-transform focus-visible:outline-2 focus-visible:outline-blue-600 ${getCorrelationStyle(
                          r,
                          isDiagonal
                        )} ${
                          isSelected
                            ? 'ring-2 ring-slate-900 dark:ring-white'
                            : isDiagonal
                              ? 'cursor-default'
                              : 'hover:scale-[1.03] cursor-pointer'
                        }`}
                        title={
                          isDiagonal
                            ? `${rowCol.label} (1.00)`
                            : `Click to plot ${rowCol.label} vs ${colCol.label} (r = ${r !== null ? r.toFixed(2) : 'N/A'})`
                        }
                      >
                        {r !== null ? (r >= 0 && !isDiagonal ? `+${r.toFixed(2)}` : r.toFixed(2)) : '—'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
        <span>Click any off-diagonal cell to inspect the pair in the scatter chart.</span>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>-1.0 inverse</span>
          <span aria-hidden="true">·</span>
          <span>0.0 neutral</span>
          <span aria-hidden="true">·</span>
          <span>+1.0 direct</span>
        </div>
      </div>
    </div>
  );
};

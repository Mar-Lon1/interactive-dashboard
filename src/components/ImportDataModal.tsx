import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Table, Upload, X } from 'lucide-react';
import { Dataset } from '../types/data';
import { buildDatasetFromRaw, inferSchema, parseRawInput } from '../utils/dataEngine';

interface ImportDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportDataset: (dataset: Dataset) => void;
}

type ImportMode = 'paste' | 'file' | 'manual';

export const ImportDataModal: React.FC<ImportDataModalProps> = ({
  isOpen,
  onClose,
  onImportDataset,
}) => {
  const [mode, setMode] = useState<ImportMode>('paste');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rawText, setRawText] = useState('');
  const [manualHeaders, setManualHeaders] = useState('Category, Value, Target');
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const previewResult = useMemo(() => {
    if (mode === 'manual') {
      const headers = manualHeaders
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean);
      if (headers.length === 0) {
        return { error: 'Enter at least one column header separated by commas.', data: null };
      }
      const starterRow: Record<string, unknown> = {};
      headers.forEach((h, i) => {
        starterRow[h] = i === 0 ? 'Item 1' : 0;
      });
      return { error: null, data: inferSchema([starterRow]), rawRows: [starterRow] };
    }

    if (!rawText.trim()) {
      return { error: null, data: null, rawRows: null };
    }

    try {
      const parsed = parseRawInput(rawText);
      const inferred = inferSchema(parsed);
      return { error: null, data: inferred, rawRows: parsed };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Unable to parse input.',
        data: null,
        rawRows: null,
      };
    }
  }, [mode, rawText, manualHeaders]);

  if (!isOpen) return null;

  const handleFile = (file: File) => {
    setFileError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawText(content);
      if (!name.trim()) {
        setName(file.name.replace(/\.(csv|tsv|json|txt)$/i, ''));
      }
      setMode('paste');
    };
    reader.onerror = () => {
      setFileError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!previewResult.rawRows || !previewResult.data) return;
    const dataset = buildDatasetFromRaw(
      name.trim() || 'Custom Dataset',
      description.trim(),
      previewResult.rawRows,
      false
    );
    onImportDataset(dataset);
    setName('');
    setDescription('');
    setRawText('');
    setFileError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Import Data
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Supports CSV, TSV (copy-paste from Excel or Google Sheets), and JSON
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
            {(
              [
                { id: 'paste', label: 'Paste CSV / JSON', icon: FileSpreadsheet },
                { id: 'file', label: 'Upload File', icon: Upload },
                { id: 'manual', label: 'Blank Table', icon: Table },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === tab.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Dataset Name & Description */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Dataset Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Q4 Revenue Report"
                className="w-full h-9 px-3 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief context about this dataset"
                className="w-full h-9 px-3 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Mode Content */}
          {mode === 'paste' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Paste Data (CSV, Tab-separated from spreadsheets, or JSON)
              </label>
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  'Month,Category,Sales,Units\nJan 2026,Hardware,42500,180\nFeb 2026,Software,51200,240'
                }
                className="w-full p-3 font-mono text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 resize-y"
              />
            </div>
          )}

          {mode === 'file' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFile(f);
              }}
              className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
                dragActive
                  ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40'
              }`}
            >
              <Upload className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Drop a .csv, .tsv, or .json file here
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                Files stay strictly in your browser — nothing is uploaded externally
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.json,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
              >
                Browse Files
              </button>
              {fileError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-3">{fileError}</p>
              )}
            </div>
          )}

          {mode === 'manual' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Column Headers (comma-separated)
              </label>
              <input
                type="text"
                value={manualHeaders}
                onChange={(e) => setManualHeaders(e.target.value)}
                placeholder="Date, Product, Revenue, Quantity"
                className="w-full h-9 px-3 font-mono text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Once created, switch to Data Table to add and edit rows directly.
              </p>
            </div>
          )}

          {/* Validation & Live Schema Preview */}
          {previewResult.error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{previewResult.error}</span>
            </div>
          )}

          {previewResult.data && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    Ready to import · {previewResult.data.rows.length.toLocaleString()} rows ·{' '}
                    {previewResult.data.columns.length} columns
                  </span>
                </div>
                <span className="text-slate-400">Previewing first 4 rows</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-left">
                      {previewResult.data.columns.slice(0, 7).map((col) => (
                        <th key={col.key} className="px-3 py-2 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {col.label}{' '}
                          <span className="font-mono text-[10px] font-normal text-slate-400">
                            ({col.type})
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {previewResult.data.rows.slice(0, 4).map((row, rIdx) => (
                      <tr key={rIdx}>
                        {previewResult.data!.columns.slice(0, 7).map((col) => (
                          <td
                            key={col.key}
                            className="px-3 py-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[160px]"
                          >
                            {row[col.key] === null ? '—' : String(row[col.key])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!previewResult.data}
            onClick={handleConfirmImport}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
          >
            Load Into Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};

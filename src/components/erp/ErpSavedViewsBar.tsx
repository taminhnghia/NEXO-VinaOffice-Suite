import React, { useState } from 'react';
import { Bookmark, Plus, X } from 'lucide-react';

export interface ErpSavedViewItem<TFilter> {
  id: string;
  label: string;
  filter: TFilter;
  builtin?: boolean;
}

interface ErpSavedViewsBarProps<TFilter> {
  storageKey: string;
  builtins: ErpSavedViewItem<TFilter>[];
  currentFilter: TFilter;
  activeViewId: string | null;
  onApplyView: (view: ErpSavedViewItem<TFilter>) => void;
}

function readCustomViews<TFilter>(storageKey: string): ErpSavedViewItem<TFilter>[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function ErpSavedViewsBar<TFilter>({
  storageKey,
  builtins,
  currentFilter,
  activeViewId,
  onApplyView,
}: ErpSavedViewsBarProps<TFilter>) {
  const [customViews, setCustomViews] = useState<ErpSavedViewItem<TFilter>[]>(() =>
    readCustomViews<TFilter>(storageKey)
  );
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const persist = (next: ErpSavedViewItem<TFilter>[]) => {
    setCustomViews(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next.slice(0, 12)));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newName.trim().slice(0, 32);
    if (!label) return;
    const item: ErpSavedViewItem<TFilter> = {
      id: `sv_${Date.now().toString(36)}`,
      label,
      filter: currentFilter,
    };
    persist([item, ...customViews]);
    onApplyView(item);
    setNewName('');
    setAdding(false);
  };

  const handleDelete = (id: string) => {
    persist(customViews.filter((v) => v.id !== id));
  };

  const allViews = [...builtins, ...customViews];

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className="inline-flex items-center gap-1 text-slate-500 font-medium mr-1">
        <Bookmark className="w-3 h-3" />
        Chế độ xem:
      </span>
      {allViews.map((v) => {
        const active = v.id === activeViewId;
        return (
          <div
            key={v.id}
            className={`inline-flex items-center rounded-md border transition-colors ${
              active
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={() => onApplyView(v)}
              className="px-2 py-1 cursor-pointer whitespace-nowrap"
            >
              {v.label}
            </button>
            {!v.builtin && (
              <button
                type="button"
                onClick={() => handleDelete(v.id)}
                title="Xóa chế độ xem đã lưu"
                className="pr-1.5 pl-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        );
      })}
      {!adding ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 dark:border-slate-700 px-2 py-1 text-slate-500 hover:text-indigo-600 hover:border-indigo-400 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Lưu bộ lọc
        </button>
      ) : (
        <form onSubmit={handleSave} className="inline-flex items-center gap-1">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Tên góc nhìn..."
            className="w-32 rounded-md border border-indigo-400 bg-white dark:bg-slate-950 px-2 py-0.5 text-[11px]"
          />
          <button
            type="submit"
            className="rounded-md bg-indigo-600 px-2 py-0.5 text-white font-semibold cursor-pointer"
          >
            Lưu
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setNewName('');
            }}
            className="rounded-md border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 text-slate-500 cursor-pointer"
          >
            Hủy
          </button>
        </form>
      )}
    </div>
  );
}

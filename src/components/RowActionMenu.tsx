import React, {useEffect, useRef, useState} from 'react';
import {Edit3, Eye, EyeOff, MoreVertical, Trash2} from 'lucide-react';

interface RowActionMenuProps {
  isHidden?: boolean;
  ariaLabel: string;
  onToggleHide: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export const RowActionMenu: React.FC<RowActionMenuProps> = ({
  isHidden = false,
  ariaLabel,
  onToggleHide,
  onEdit,
  onDelete,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const stop = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  return (
    <div ref={containerRef} className="relative shrink-0" onClick={stop}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 active:bg-slate-200 transition-colors"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <MoreVertical className="w-5 h-5" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1 z-40 w-44 rounded-xl bg-white border border-slate-200 shadow-lg py-1.5"
        >
          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onToggleHide();
            }}
            className="w-full min-h-[42px] px-3.5 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {isHidden ? (
              <Eye className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <EyeOff className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span className="whitespace-nowrap">
              {isHidden ? 'আবার দেখান' : 'হাইড করুন'}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onEdit();
            }}
            className="w-full min-h-[42px] px-3.5 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Edit3 className="w-4 h-4 text-slate-600 shrink-0" />
            <span className="whitespace-nowrap">নাম পরিবর্তন</span>
          </button>

          <div className="my-1 border-t border-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onDelete();
            }}
            className="w-full min-h-[42px] px-3.5 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="whitespace-nowrap">মুছে ফেলুন</span>
          </button>
        </div>
      )}
    </div>
  );
};

import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  History,
  LayoutDashboard,
  Table2,
  Target,
} from 'lucide-react';
import { WorkspaceTab } from '../types/finance';

export interface BottomNavItem {
  id: WorkspaceTab;
  label: string;
  description: string;
  count?: number;
}

interface BottomNavBarProps {
  items: BottomNavItem[];
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  ariaLabel: string;
  iconDescriptions?: boolean;
  reduceMotion?: boolean;
}

const TAB_ICONS: Record<WorkspaceTab, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  spreadsheet: Table2,
  bills: CalendarClock,
  goals: Target,
  history: History,
};

export function BottomNavBar({
  items,
  activeTab,
  onSelectTab,
  ariaLabel,
  iconDescriptions = false,
  reduceMotion = false,
}: BottomNavBarProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    scrollLeft: number;
    moved: boolean;
  }>({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollAffordance = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    updateScrollAffordance();
    window.addEventListener('resize', updateScrollAffordance);
    return () => window.removeEventListener('resize', updateScrollAffordance);
  }, [items]);

  // Centraliza suavemente a aba selecionada quando há rolagem horizontal
  useEffect(() => {
    const btn = itemRefs.current[activeTab];
    if (!btn) return;
    btn.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeTab, reduceMotion]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * 150,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      isDown: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state.isDown) return;
    const el = scrollRef.current;
    if (!el) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 6) {
      state.moved = true;
      el.scrollLeft = state.scrollLeft - dx;
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current.isDown = false;
    window.setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 40);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % items.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = items.length - 1;
    }
    if (nextIndex !== null) {
      e.preventDefault();
      const targetItem = items[nextIndex];
      onSelectTab(targetItem.id);
      itemRefs.current[targetItem.id]?.focus();
    }
  };

  return (
    <nav
      aria-label={ariaLabel}
      className="fixed bottom-0 left-0 right-0 z-30 px-2 sm:px-6 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 pointer-events-none"
    >
      <div className="max-w-[760px] mx-auto relative pointer-events-auto">
        <div className="bottom-nav-glass rounded-2xl sm:rounded-3xl p-1.5 relative flex items-center gap-1">
          {canScrollLeft && (
            <button
              type="button"
              data-compact-btn="true"
              onClick={() => scrollByStep(-1)}
              aria-label="Deslizar navegação para a esquerda"
              className="sm:hidden h-10 w-7 shrink-0 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-violet-300 bg-white/70 dark:bg-slate-800/70 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <div
            ref={scrollRef}
            role="tablist"
            aria-label={ariaLabel}
            onScroll={updateScrollAffordance}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="flex-1 flex items-center sm:grid sm:grid-cols-5 gap-1.5 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth touch-pan-x select-none"
          >
            {items.map((item, idx) => {
              const Icon = TAB_ICONS[item.id];
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[item.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={
                    typeof item.count === 'number' && item.count > 0
                      ? `${item.label} (${item.count})`
                      : item.label
                  }
                  tabIndex={isActive ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => {
                    if (dragStateRef.current.moved) return;
                    onSelectTab(item.id);
                  }}
                  className={`bottom-nav-item snap-center shrink-0 min-w-[92px] sm:min-w-0 px-3 sm:px-2 py-2 rounded-xl sm:rounded-2xl flex flex-col items-center justify-center gap-1 relative cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-violet-300 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/50'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={reduceMotion ? undefined : 'bottom-nav-active-pill'}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 460, damping: 34 }
                      }
                      aria-hidden="true"
                      className="bottom-nav-item-active absolute inset-0 rounded-xl sm:rounded-2xl pointer-events-none"
                    />
                  )}
                  <div className="relative z-10 inline-flex items-center justify-center">
                    <Icon
                      className={`w-[19px] h-[19px] shrink-0 transition-transform duration-150 ${
                        isActive ? 'scale-110' : ''
                      }`}
                      aria-hidden="true"
                    />
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span
                        className={`ml-1 text-[10px] font-bold font-tabular leading-none ${
                          isActive
                            ? 'text-indigo-100'
                            : 'text-indigo-600 dark:text-violet-300'
                        }`}
                      >
                        ({item.count})
                      </span>
                    )}
                  </div>

                  <span className="relative z-10 text-[11px] font-bold leading-none whitespace-nowrap tracking-tight">
                    {item.label}
                  </span>

                  {iconDescriptions && (
                    <span
                      className={`relative z-10 text-[9px] leading-none whitespace-nowrap ${
                        isActive
                          ? 'text-indigo-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.description}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {canScrollRight && (
            <button
              type="button"
              data-compact-btn="true"
              onClick={() => scrollByStep(1)}
              aria-label="Deslizar navegação para a direita"
              className="sm:hidden h-10 w-7 shrink-0 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-violet-300 bg-white/70 dark:bg-slate-800/70 transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}

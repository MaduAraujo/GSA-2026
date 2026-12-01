import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Clock, X } from 'lucide-react';
import { getBoundsRect } from '../utils/popupBounds';

interface TimePickerProps {
  id?: string;
  value: string;
  onChange: (time: string) => void;
  placeholder?: string;
  after?: string;
  clearable?: boolean;
}

const POPUP_WIDTH = 208;
const POPUP_HEIGHT = 288;
const POPUP_MARGIN = 8;

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

function splitTime(value: string): [string, string] | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return match ? [match[1]!, match[2]!] : null;
}

export function TimePicker({ id, value, onChange, placeholder = '', after, clearable }: TimePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(() => setIsOpen(false));

  const selected = splitTime(value);
  const min = after ? splitTime(after) : null;
  const [draftHour, setDraftHour] = useState<string | null>(null);
  const activeHour = draftHour ?? selected?.[0] ?? null;

  const isHourDisabled = (h: string) => !!min && (h < min[0] || (h === min[0] && min[1] === '55'));
  const isMinuteDisabled = (m: string) =>
    !!min && !!activeHour && (activeHour < min[0] || (activeHour === min[0] && m <= min[1]));

  useEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const bounds = getBoundsRect(buttonRef.current);
      const popupHeight = popupRef.current?.offsetHeight || POPUP_HEIGHT;
      const left = Math.min(Math.max(rect.left, bounds.left + POPUP_MARGIN), bounds.right - POPUP_WIDTH - POPUP_MARGIN);
      const fitsBelow = rect.bottom + 8 + popupHeight <= bounds.bottom - POPUP_MARGIN;
      const top = fitsBelow ? rect.bottom + 8 : Math.max(bounds.top + POPUP_MARGIN, rect.top - popupHeight - 8);
      setPopupPosition({ top, left });
    };
    updatePosition();

    popupRef.current
      ?.querySelectorAll<HTMLElement>('[aria-selected="true"], [data-first-enabled]')
      .forEach((el) => el.scrollIntoView?.({ block: 'center' }));

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) close();
    };
    const handleScroll = (e: Event) => {
      if (popupRef.current?.contains(e.target as Node)) return;
      close();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey, true);
    window.addEventListener('resize', updatePosition);
    document.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('resize', updatePosition);
      document.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen]);

  const toggle = () => {
    setDraftHour(null);
    setIsOpen((v) => !v);
  };

  const pickHour = (h: string) => {
    setDraftHour(h);
    const keep = selected?.[1] ?? '00';
    const firstValid = MINUTES.find((m) => !(min && (h < min[0] || (h === min[0] && m <= min[1])))) ?? '00';
    const minute = min && h === min[0] && keep <= min[1] ? firstValid : keep;
    onChange(`${h}:${minute}`);
  };

  const pickMinute = (m: string) => {
    const h = activeHour ?? '00';
    onChange(`${h}:${m}`);
    setIsOpen(false);
    buttonRef.current?.focus();
  };

  const optionClass = (isSelected: boolean, disabled: boolean) =>
    `w-full rounded-lg py-1.5 text-sm font-medium tabular-nums transition-colors ${
      isSelected
        ? 'bg-primary text-white font-bold'
        : disabled
          ? 'text-gray-300 cursor-not-allowed'
          : 'text-gray-700 hover:bg-gray-100'
    }`;

  const firstEnabledHour = HOURS.find((h) => !isHourDisabled(h));
  const firstEnabledMinute = MINUTES.find((m) => !isMinuteDisabled(m));

  return (
    <div className="relative" ref={containerRef}>
      <div className="relative">
        <button
          id={id}
          ref={buttonRef}
          type="button"
          onClick={toggle}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          className="w-full flex items-center gap-2.5 pl-3.5 pr-3 py-2.5 rounded-xl text-sm text-left border border-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus:border-primary bg-surface-muted hover:border-gray-300 transition-colors"
        >
          <Clock aria-hidden="true" className="w-4 h-4 text-primary shrink-0" />
          <span className={`tabular-nums ${value ? 'text-gray-900 font-medium' : 'text-gray-400'}`}>
            {value || placeholder}
          </span>
        </button>
        {clearable && value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Limpar horário"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X aria-hidden="true" className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isOpen && (
        <div
          ref={popupRef}
          role="dialog"
          aria-label="Selecionar horário"
          style={{ position: 'fixed', top: popupPosition.top, left: popupPosition.left, width: POPUP_WIDTH }}
          className="rounded-2xl bg-white border border-gray-200 shadow-lg p-2 z-20"
        >
          <div className="grid grid-cols-2 gap-2 px-1 pb-1.5 text-center text-2xs font-semibold uppercase tracking-wide text-gray-400">
            <span>Hora</span>
            <span>Minuto</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <ul
              role="listbox"
              aria-label="Hora"
              className="max-h-60 overflow-y-auto overscroll-contain space-y-0.5 pr-0.5"
            >
              {HOURS.map((h) => {
                const disabled = isHourDisabled(h);
                const isSelected = h === activeHour;
                return (
                  <li key={h}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      aria-label={`${h} h`}
                      data-first-enabled={!activeHour && h === firstEnabledHour ? '' : undefined}
                      disabled={disabled}
                      onClick={() => pickHour(h)}
                      className={optionClass(isSelected, disabled)}
                    >
                      {h}
                    </button>
                  </li>
                );
              })}
            </ul>
            <ul
              role="listbox"
              aria-label="Minuto"
              className="max-h-60 overflow-y-auto overscroll-contain space-y-0.5 pr-0.5"
            >
              {MINUTES.map((m) => {
                const disabled = isMinuteDisabled(m);
                const isSelected = !!activeHour && activeHour === selected?.[0] && m === selected?.[1];
                return (
                  <li key={m}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      aria-label={`${m} min`}
                      data-first-enabled={!selected && m === firstEnabledMinute ? '' : undefined}
                      disabled={disabled}
                      onClick={() => pickMinute(m)}
                      className={optionClass(isSelected, disabled)}
                    >
                      {m}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

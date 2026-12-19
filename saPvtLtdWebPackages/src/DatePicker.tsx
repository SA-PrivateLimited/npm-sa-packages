import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {createPortal} from 'react-dom';
import {FieldWrap} from './FieldWrap.js';
import {Icon} from './Icon.js';
import {useMobileSheet, useOverlayScrollLock} from './useMobileSheetOverlay.js';

export interface DatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  label?: string;
  error?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
  testId?: string;
  /** Show Clear for optional dates such as date of birth. */
  allowClear?: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseIso(iso: string): {year: number; month: number; day: number} | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function formatDisplay(iso: string): string {
  const parsed = parseIso(iso);
  if (!parsed) return '';
  return new Date(parsed.year, parsed.month - 1, parsed.day).toLocaleDateString(
    'en-IN',
    {day: 'numeric', month: 'short', year: 'numeric'},
  );
}

function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function isOutOfRange(iso: string, min?: string, max?: string): boolean {
  if (min && iso < min) return true;
  if (max && iso > max) return true;
  return false;
}

function yearBounds(min?: string, max?: string): {start: number; end: number} {
  const currentYear = new Date().getFullYear();
  const minYear = parseIso(min || '')?.year;
  const maxYear = parseIso(max || '')?.year;
  const start = minYear ?? 1920;
  const end = maxYear ?? currentYear + 10;
  return start <= end ? {start, end} : {start: end, end: start};
}

function monthHasSelectableDay(
  year: number,
  month: number,
  min?: string,
  max?: string,
): boolean {
  const count = daysInMonth(year, month);
  for (let day = 1; day <= count; day += 1) {
    if (!isOutOfRange(toIso(year, month, day), min, max)) return true;
  }
  return false;
}

/** Custom calendar date picker. Value is `YYYY-MM-DD`. */
export function DatePicker({
  value,
  onChange,
  label,
  error,
  min,
  max,
  disabled = false,
  placeholder = 'Select date',
  className = '',
  style,
  testId = 'hs-datepicker',
  allowClear = false,
}: DatePickerProps) {
  const autoId = useId();
  const triggerId = `hs-datepicker-${autoId}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const isMobileSheet = useMobileSheet();
  const [open, setOpen] = useState(false);
  const selected = parseIso(value);
  const today = todayIso();
  const initial = selected || parseIso(today)!;
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [desktopStyle, setDesktopStyle] = useState<CSSProperties>({});

  useOverlayScrollLock(open && isMobileSheet);

  useEffect(() => {
    if (!open) return;
    const next = parseIso(value) || parseIso(todayIso())!;
    setViewYear(next.year);
    setViewMonth(next.month);
  }, [open, value]);

  useLayoutEffect(() => {
    if (!open || isMobileSheet) return;
    const update = () => {
      const el = rootRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const gap = 6;
      const panelH = 380;
      const width = Math.min(328, window.innerWidth - 16);
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
      const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
      const openUp = spaceBelow < 240 && rect.top > spaceBelow;
      setDesktopStyle({
        position: 'fixed',
        left,
        width,
        zIndex: 1100,
        ...(openUp
          ? {bottom: window.innerHeight - rect.top + gap, top: 'auto'}
          : {top: rect.bottom + gap, bottom: 'auto'}),
        maxHeight: Math.min(panelH, Math.max(240, openUp ? rect.top - gap - 8 : spaceBelow)),
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, isMobileSheet]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || overlayRef.current?.contains(target)) {
        return;
      }
      if (overlayRef.current?.contains(document.activeElement)) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
    const count = daysInMonth(viewYear, viewMonth);
    const blanks = Array.from({length: firstWeekday}, (_, index) => ({
      key: `blank-${index}`,
      iso: '',
      day: 0,
    }));
    const days = Array.from({length: count}, (_, index) => {
      const day = index + 1;
      return {key: toIso(viewYear, viewMonth, day), iso: toIso(viewYear, viewMonth, day), day};
    });
    return [...blanks, ...days];
  }, [viewMonth, viewYear]);

  const years = useMemo(() => {
    const {start, end} = yearBounds(min, max);
    const list: number[] = [];
    for (let year = end; year >= start; year -= 1) list.push(year);
    return list;
  }, [min, max]);

  const setPeriod = (year: number, month: number) => {
    setViewYear(year);
    setViewMonth(month);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth - 1 + delta, 1);
    setPeriod(next.getFullYear(), next.getMonth() + 1);
  };

  const choose = (iso: string) => {
    if (!iso || isOutOfRange(iso, min, max)) return;
    onChange(iso);
    setOpen(false);
  };

  const onTriggerKey = (event: KeyboardEvent) => {
    if (disabled) return;
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
    }
  };

  const calendar = (
    <div className="hs-cal" role="dialog" aria-label={label || 'Choose date'}>
      <div className="hs-cal__head">
        <button
          type="button"
          className="hs-cal__nav"
          aria-label="Previous month"
          onClick={() => shiftMonth(-1)}>
          <Icon name="chevron_left" size={20} />
        </button>
        <div className="hs-cal__period">
          <select
            className="hs-cal__month"
            aria-label="Month"
            value={viewMonth}
            onChange={(event) => setPeriod(viewYear, Number(event.target.value))}>
            {MONTHS.map((name, index) => {
              const month = index + 1;
              return (
                <option
                  key={name}
                  value={month}
                  disabled={!monthHasSelectableDay(viewYear, month, min, max)}>
                  {name}
                </option>
              );
            })}
          </select>
          <select
            className="hs-cal__year"
            aria-label="Year"
            value={viewYear}
            onChange={(event) => {
              const year = Number(event.target.value);
              let month = viewMonth;
              if (!monthHasSelectableDay(year, month, min, max)) {
                const nextMonth = MONTHS.findIndex((_, index) =>
                  monthHasSelectableDay(year, index + 1, min, max),
                );
                if (nextMonth >= 0) month = nextMonth + 1;
              }
              setPeriod(year, month);
            }}>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="hs-cal__nav"
          aria-label="Next month"
          onClick={() => shiftMonth(1)}>
          <Icon name="chevron_right" size={20} />
        </button>
      </div>
      <div className="hs-cal__week" aria-hidden>
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="hs-cal__grid">
        {cells.map((cell) =>
          cell.day === 0 ? (
            <span key={cell.key} className="hs-cal__empty" />
          ) : (
            <button
              key={cell.key}
              type="button"
              className={[
                'hs-cal__day',
                cell.iso === value ? 'is-selected' : '',
                cell.iso === today ? 'is-today' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={isOutOfRange(cell.iso, min, max)}
              aria-pressed={cell.iso === value}
              onClick={() => choose(cell.iso)}>
              {cell.day}
            </button>
          ),
        )}
      </div>
      <div className="hs-cal__foot">
        {allowClear && value ? (
          <button
            type="button"
            className="hs-cal__today"
            onClick={() => {
              onChange('');
              setOpen(false);
            }}>
            Clear
          </button>
        ) : null}
        <button
          type="button"
          className="hs-cal__today"
          disabled={isOutOfRange(today, min, max)}
          onClick={() => choose(today)}>
          Today
        </button>
      </div>
    </div>
  );

  const overlay = open
    ? createPortal(
        isMobileSheet ? (
          <div ref={overlayRef} className="hs-cal__mobile-overlay">
            <button
              type="button"
              className="hs-cal__backdrop"
              aria-label="Close calendar"
              onClick={() => setOpen(false)}
            />
            <div className="hs-cal__sheet">
              <div className="hs-cal__handle" />
              {calendar}
            </div>
          </div>
        ) : (
          <div ref={overlayRef} className="hs-cal__desktop-overlay" style={desktopStyle}>
            {calendar}
          </div>
        ),
        document.body,
      )
    : null;

  return (
    <FieldWrap
      label={label}
      htmlFor={triggerId}
      className={`hs-datepicker ${error ? 'hs-datepicker--error' : ''} ${className}`.trim()}>
      <div
        ref={rootRef}
        className={`hs-datepicker__control${open ? ' is-open' : ''}${
          disabled ? ' is-disabled' : ''
        }`}
        style={style}
        data-testid={testId}>
        <button
          type="button"
          id={triggerId}
          className="hs-datepicker__trigger"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={Boolean(error) || undefined}
          onClick={() => !disabled && setOpen((current) => !current)}
          onKeyDown={onTriggerKey}>
          <span className={value ? 'hs-datepicker__value' : 'hs-datepicker__placeholder'}>
            {value ? formatDisplay(value) : placeholder}
          </span>
          <Icon name="calendar_month" size={20} className="hs-datepicker__icon" />
        </button>
        {overlay}
      </div>
      {error ? <p className="hs-field-error">{error}</p> : null}
    </FieldWrap>
  );
}

import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, } from 'react';
import { createPortal } from 'react-dom';
import { FieldWrap } from './FieldWrap.js';
import { Icon } from './Icon.js';
import { useMobileSheet, useOverlayScrollLock } from './useMobileSheetOverlay.js';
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
function parseIso(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!match)
        return null;
    return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
    };
}
function toIso(year, month, day) {
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
function daysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
}
function formatDisplay(iso) {
    const parsed = parseIso(iso);
    if (!parsed)
        return '';
    return new Date(parsed.year, parsed.month - 1, parsed.day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function todayIso() {
    const now = new Date();
    return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
function isOutOfRange(iso, min, max) {
    if (min && iso < min)
        return true;
    if (max && iso > max)
        return true;
    return false;
}
function yearBounds(min, max) {
    const currentYear = new Date().getFullYear();
    const minYear = parseIso(min || '')?.year;
    const maxYear = parseIso(max || '')?.year;
    const start = minYear ?? 1920;
    const end = maxYear ?? currentYear + 10;
    return start <= end ? { start, end } : { start: end, end: start };
}
function monthHasSelectableDay(year, month, min, max) {
    const count = daysInMonth(year, month);
    for (let day = 1; day <= count; day += 1) {
        if (!isOutOfRange(toIso(year, month, day), min, max))
            return true;
    }
    return false;
}
/** Custom calendar date picker. Value is `YYYY-MM-DD`. */
export function DatePicker({ value, onChange, label, error, min, max, disabled = false, placeholder = 'Select date', className = '', style, testId = 'hs-datepicker', allowClear = false, }) {
    const autoId = useId();
    const triggerId = `hs-datepicker-${autoId}`;
    const rootRef = useRef(null);
    const overlayRef = useRef(null);
    const isMobileSheet = useMobileSheet();
    const [open, setOpen] = useState(false);
    const selected = parseIso(value);
    const today = todayIso();
    const initial = selected || parseIso(today);
    const [viewYear, setViewYear] = useState(initial.year);
    const [viewMonth, setViewMonth] = useState(initial.month);
    const [desktopStyle, setDesktopStyle] = useState({});
    useOverlayScrollLock(open && isMobileSheet);
    useEffect(() => {
        if (!open)
            return;
        const next = parseIso(value) || parseIso(todayIso());
        setViewYear(next.year);
        setViewMonth(next.month);
    }, [open, value]);
    useLayoutEffect(() => {
        if (!open || isMobileSheet)
            return;
        const update = () => {
            const el = rootRef.current;
            if (!el)
                return;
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
                    ? { bottom: window.innerHeight - rect.top + gap, top: 'auto' }
                    : { top: rect.bottom + gap, bottom: 'auto' }),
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
        if (!open)
            return;
        const onKey = (event) => {
            if (event.key === 'Escape')
                setOpen(false);
        };
        const onPointer = (event) => {
            const target = event.target;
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
        const blanks = Array.from({ length: firstWeekday }, (_, index) => ({
            key: `blank-${index}`,
            iso: '',
            day: 0,
        }));
        const days = Array.from({ length: count }, (_, index) => {
            const day = index + 1;
            return { key: toIso(viewYear, viewMonth, day), iso: toIso(viewYear, viewMonth, day), day };
        });
        return [...blanks, ...days];
    }, [viewMonth, viewYear]);
    const years = useMemo(() => {
        const { start, end } = yearBounds(min, max);
        const list = [];
        for (let year = end; year >= start; year -= 1)
            list.push(year);
        return list;
    }, [min, max]);
    const setPeriod = (year, month) => {
        setViewYear(year);
        setViewMonth(month);
    };
    const shiftMonth = (delta) => {
        const next = new Date(viewYear, viewMonth - 1 + delta, 1);
        setPeriod(next.getFullYear(), next.getMonth() + 1);
    };
    const choose = (iso) => {
        if (!iso || isOutOfRange(iso, min, max))
            return;
        onChange(iso);
        setOpen(false);
    };
    const onTriggerKey = (event) => {
        if (disabled)
            return;
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
        }
    };
    const calendar = (_jsxs("div", { className: "hs-cal", role: "dialog", "aria-label": label || 'Choose date', children: [_jsxs("div", { className: "hs-cal__head", children: [_jsx("button", { type: "button", className: "hs-cal__nav", "aria-label": "Previous month", onClick: () => shiftMonth(-1), children: _jsx(Icon, { name: "chevron_left", size: 20 }) }), _jsxs("div", { className: "hs-cal__period", children: [_jsx("select", { className: "hs-cal__month", "aria-label": "Month", value: viewMonth, onChange: (event) => setPeriod(viewYear, Number(event.target.value)), children: MONTHS.map((name, index) => {
                                    const month = index + 1;
                                    return (_jsx("option", { value: month, disabled: !monthHasSelectableDay(viewYear, month, min, max), children: name }, name));
                                }) }), _jsx("select", { className: "hs-cal__year", "aria-label": "Year", value: viewYear, onChange: (event) => {
                                    const year = Number(event.target.value);
                                    let month = viewMonth;
                                    if (!monthHasSelectableDay(year, month, min, max)) {
                                        const nextMonth = MONTHS.findIndex((_, index) => monthHasSelectableDay(year, index + 1, min, max));
                                        if (nextMonth >= 0)
                                            month = nextMonth + 1;
                                    }
                                    setPeriod(year, month);
                                }, children: years.map((year) => (_jsx("option", { value: year, children: year }, year))) })] }), _jsx("button", { type: "button", className: "hs-cal__nav", "aria-label": "Next month", onClick: () => shiftMonth(1), children: _jsx(Icon, { name: "chevron_right", size: 20 }) })] }), _jsx("div", { className: "hs-cal__week", "aria-hidden": true, children: WEEKDAYS.map((day) => (_jsx("span", { children: day }, day))) }), _jsx("div", { className: "hs-cal__grid", children: cells.map((cell) => cell.day === 0 ? (_jsx("span", { className: "hs-cal__empty" }, cell.key)) : (_jsx("button", { type: "button", className: [
                        'hs-cal__day',
                        cell.iso === value ? 'is-selected' : '',
                        cell.iso === today ? 'is-today' : '',
                    ]
                        .filter(Boolean)
                        .join(' '), disabled: isOutOfRange(cell.iso, min, max), "aria-pressed": cell.iso === value, onClick: () => choose(cell.iso), children: cell.day }, cell.key))) }), _jsxs("div", { className: "hs-cal__foot", children: [allowClear && value ? (_jsx("button", { type: "button", className: "hs-cal__today", onClick: () => {
                            onChange('');
                            setOpen(false);
                        }, children: "Clear" })) : null, _jsx("button", { type: "button", className: "hs-cal__today", disabled: isOutOfRange(today, min, max), onClick: () => choose(today), children: "Today" })] })] }));
    const overlay = open
        ? createPortal(isMobileSheet ? (_jsxs("div", { ref: overlayRef, className: "hs-cal__mobile-overlay", children: [_jsx("button", { type: "button", className: "hs-cal__backdrop", "aria-label": "Close calendar", onClick: () => setOpen(false) }), _jsxs("div", { className: "hs-cal__sheet", children: [_jsx("div", { className: "hs-cal__handle" }), calendar] })] })) : (_jsx("div", { ref: overlayRef, className: "hs-cal__desktop-overlay", style: desktopStyle, children: calendar })), document.body)
        : null;
    return (_jsxs(FieldWrap, { label: label, htmlFor: triggerId, className: `hs-datepicker ${error ? 'hs-datepicker--error' : ''} ${className}`.trim(), children: [_jsxs("div", { ref: rootRef, className: `hs-datepicker__control${open ? ' is-open' : ''}${disabled ? ' is-disabled' : ''}`, style: style, "data-testid": testId, children: [_jsxs("button", { type: "button", id: triggerId, className: "hs-datepicker__trigger", disabled: disabled, "aria-haspopup": "dialog", "aria-expanded": open, "aria-invalid": Boolean(error) || undefined, onClick: () => !disabled && setOpen((current) => !current), onKeyDown: onTriggerKey, children: [_jsx("span", { className: value ? 'hs-datepicker__value' : 'hs-datepicker__placeholder', children: value ? formatDisplay(value) : placeholder }), _jsx(Icon, { name: "calendar_month", size: 20, className: "hs-datepicker__icon" })] }), overlay] }), error ? _jsx("p", { className: "hs-field-error", children: error }) : null] }));
}

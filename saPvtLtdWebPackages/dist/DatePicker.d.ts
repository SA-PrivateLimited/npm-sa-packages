import { type CSSProperties } from 'react';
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
/** Custom calendar date picker. Value is `YYYY-MM-DD`. */
export declare function DatePicker({ value, onChange, label, error, min, max, disabled, placeholder, className, style, testId, allowClear, }: DatePickerProps): import("react").JSX.Element;
//# sourceMappingURL=DatePicker.d.ts.map
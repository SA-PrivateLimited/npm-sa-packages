import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Dialog } from './Modal.js';
import { Button } from './Button.js';
import { Icon } from './Icon.js';
const TYPE_ICON = {
    danger: 'delete',
    warning: 'warning',
    success: 'check_circle',
    info: 'info',
};
export function ConfirmDialog({ open, title, message, confirmText = 'Confirm', cancelText = 'Cancel', onConfirm, onCancel, type = 'info', loading = false, className = '', style, testId = 'hs-confirm', }) {
    return (_jsx(Dialog, { open: open, onClose: onCancel, title: _jsxs("span", { className: "hs-confirm__head", children: [_jsx("span", { className: `hs-confirm__icon hs-confirm__icon--${type}`, children: _jsx(Icon, { name: TYPE_ICON[type], size: 22 }) }), title] }), showClose: false, size: "sm", className: `hs-confirm hs-confirm--${type} ${className}`.trim(), style: style, testId: testId, footer: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: onCancel, disabled: loading, children: cancelText }), _jsx(Button, { variant: type === 'danger' ? 'danger' : 'primary', onClick: onConfirm, loading: loading, children: confirmText })] }), children: _jsx("p", { className: "hs-confirm__message", children: message }) }));
}

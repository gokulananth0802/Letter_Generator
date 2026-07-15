import React, { useEffect } from 'react';

/**
 * Toast alert component.
 * @param {Object} props
 * @param {Array} props.toasts - List of toast objects: { id, message, type }
 * @param {Function} props.onClose - Callback to dismiss a toast by ID
 */
export default function Toast({ toasts, onClose }) {
  useEffect(() => {
    if (toasts.length > 0) {
      const latestToast = toasts[toasts.length - 1];
      // Automatically dismiss the toast after 5 seconds
      const timer = setTimeout(() => {
        onClose(latestToast.id);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toasts, onClose]);

  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          <span className="toast-icon" role="img" aria-label={toast.type}>
            {toast.type === 'danger' ? '❌' : '✅'}
          </span>
          <div className="toast-message">{toast.message}</div>
          <button
            type="button"
            className="toast-close"
            onClick={() => onClose(toast.id)}
            aria-label="Close"
          >
            &times;
          </button>
        </div>
      ))}
    </div>
  );
}

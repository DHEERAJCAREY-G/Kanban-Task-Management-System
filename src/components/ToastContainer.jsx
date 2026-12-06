import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { dismissToast } from '../store';
import { CloseIcon } from './Icons';

const TYPE_STYLES = {
  success: 'border-[#A5DAC0] bg-[#EFFAF3] text-[#1F5B3F]',
  error: 'border-[#F5AFA3] bg-[#FFF0EE] text-[#8A2B21]',
  info: 'border-[#C9B8F5] bg-[#F6F3FE] text-[#3E2F6B]',
};

function ToastItem({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => onDismiss(toast.id), 4500);
    return () => clearTimeout(timer);
  }, [paused, toast.id, onDismiss]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`tf-toast-enter pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-lg transition-all ${
        TYPE_STYLES[toast.type] || TYPE_STYLES.info
      }`}
    >
      <p className="flex-1 break-words text-sm font-medium leading-snug">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="rounded-lg p-1 opacity-70 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-[#4A3780]"
      >
        <CloseIcon />
      </button>
    </div>
  );
}

export default function ToastContainer() {
  const toasts = useSelector((s) => s.toasts);
  const dispatch = useDispatch();

  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100%-2rem))] flex-col gap-2"
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={(id) => dispatch(dismissToast(id))} />
      ))}
    </div>
  );
}

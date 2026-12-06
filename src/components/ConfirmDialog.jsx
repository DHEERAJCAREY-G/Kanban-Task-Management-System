import React, { useEffect, useId, useRef } from 'react';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  busy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      className="w-[min(26rem,calc(100%-2rem))]"
    >
      <div className="rounded-3xl border border-[#EDE4D6] bg-white p-6 shadow-2xl">
        <h1 id={titleId} className="text-lg font-bold text-[#29283A]">
          {title}
        </h1>
        <p id={descId} className="mt-2 text-sm leading-relaxed text-[#6B6880]">
          {description}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={onCancel}
            className="rounded-xl border border-[#EDE4D6] bg-[#FFF9F0] px-4 py-2 text-sm font-semibold text-[#29283A] transition hover:bg-[#F6EFE4] active:scale-[0.98]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="rounded-xl bg-[#D95D4E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#C24A3C] active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

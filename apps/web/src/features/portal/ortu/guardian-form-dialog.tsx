'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Native modal behavior supplies keyboard focus containment and Escape dismissal. */
export function GuardianFormDialog({ children, labelledBy, onClose }: { children: ReactNode; labelledBy: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); previousFocus?.focus(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={labelledBy} className="guardian-form-dialog" onCancel={(event) => { event.preventDefault(); onClose(); }}>{children}</dialog>;
}

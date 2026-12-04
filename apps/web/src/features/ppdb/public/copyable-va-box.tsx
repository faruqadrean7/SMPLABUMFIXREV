'use client';

import React, { useState } from 'react';
import { Check, Copy, CreditCard } from 'lucide-react';

export interface CopyableVaBoxProps {
  bankName?: string | null;
  vaNumber?: string | null;
  accountName?: string | null;
  feeNote?: string | null;
  title?: string;
}

export function CopyableVaBox({
  bankName,
  vaNumber,
  accountName,
  feeNote,
  title = 'Nomor Virtual Account / Rekening Pembayaran',
}: CopyableVaBoxProps) {
  const [copied, setCopied] = useState(false);
  const cleanVa = vaNumber?.trim() || '';

  const handleCopy = async () => {
    if (!cleanVa) return;
    let success = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(cleanVa);
        success = true;
      } catch {
        success = false;
      }
    }
    if (!success && typeof document !== 'undefined') {
      try {
        const el = document.createElement('textarea');
        el.value = cleanVa;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        success = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        success = false;
      }
    }
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      className="rounded-xl border border-[#C8DFEE] bg-[#F4F9FD] p-4 space-y-2.5"
      data-testid="spmb-va-payment-box"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A3D62] text-white">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#062940]">{title}</p>
            {bankName?.trim() && (
              <p className="text-[11px] font-medium text-[#0A3D62]">{bankName.trim()}</p>
            )}
          </div>
        </div>
        {feeNote?.trim() && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
            {feeNote.trim()}
          </span>
        )}
      </div>

      {cleanVa ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-2xs">
          <div className="flex-1 min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Nomor VA / Rekening
            </span>
            <input
              type="text"
              readOnly
              aria-label="Nomor Virtual Account atau Rekening Pembayaran"
              value={cleanVa}
              onClick={(e) => e.currentTarget.select()}
              className="w-full bg-transparent font-mono text-base font-extrabold tracking-wider text-[#062940] focus:outline-none select-all"
            />
            {accountName?.trim() && (
              <span className="block text-[11px] text-slate-500">
                a.n. <strong className="text-slate-700">{accountName.trim()}</strong>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors shrink-0 ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-[#0A3D62] text-white hover:bg-[#062940]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Salin Nomor</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Nomor Virtual Account / Rekening resmi belum tersedia (sedang menunggu konfirmasi bendahara sekolah). Silakan hubungi WhatsApp Admin SPMB sebelum melakukan transfer.
        </p>
      )}
    </div>
  );
}

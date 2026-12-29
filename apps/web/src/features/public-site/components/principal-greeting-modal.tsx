'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import { X, Quote } from 'lucide-react';
import { PRINCIPAL_STATEMENT } from '@/features/public-site/content/profile';

interface PrincipalGreetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  principalName: string;
  principalRole: string;
  principalPhotoUrl: string;
}

export function PrincipalGreetingModal({
  isOpen,
  onClose,
  principalName,
  principalRole,
  principalPhotoUrl,
}: PrincipalGreetingModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="principal-greeting-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[85vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 bg-[#062940] text-white shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative w-12 h-14 rounded-lg overflow-hidden shrink-0 border border-white/20 bg-white/10">
              <Image
                src={principalPhotoUrl}
                alt={principalName}
                fill
                unoptimized
                sizes="48px"
                className="object-cover object-top"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[#E8C068] text-[11px] font-bold uppercase tracking-wider">
                <Quote className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Sambutan Resmi</span>
              </div>
              <h2
                id="principal-greeting-modal-title"
                className="font-pub-heading text-base sm:text-lg font-bold text-white truncate"
              >
                Sambutan Kepala Sekolah
              </h2>
              <p className="text-xs text-white/80 truncate">
                {principalName} &mdash; {principalRole}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup sambutan lengkap"
            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-[#C89332]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 space-y-3.5 text-sm text-slate-700 leading-relaxed">
          {PRINCIPAL_STATEMENT.paragraphs.map((paragraph, index) => {
            const isClosingTagline = paragraph.startsWith('SMP LAB UM — BERAKSI!');
            const isSalam =
              paragraph.startsWith('Assalamu’alaikum') ||
              paragraph.startsWith('Wassalamu’alaikum');

            if (isClosingTagline) {
              return (
                <div
                  key={index}
                  className="my-4 px-4 py-3 rounded-xl bg-[#062940]/5 border-l-4 border-[#C89332] font-pub-heading font-bold text-[#062940] whitespace-pre-line"
                >
                  {paragraph}
                </div>
              );
            }

            return (
              <p
                key={index}
                className={
                  isSalam
                    ? 'font-semibold italic text-[#062940]'
                    : 'text-slate-700'
                }
              >
                {paragraph}
              </p>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-100">
            <p className="font-pub-heading font-bold text-sm text-[#062940]">
              {principalName}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{principalRole}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#062940] hover:bg-[#0A3D62] text-white text-xs sm:text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#C89332]"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

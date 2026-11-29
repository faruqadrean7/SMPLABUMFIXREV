import React from 'react';
import Image from 'next/image';

type SchoolLogoProps = {
  /** Ukuran sisi dalam piksel */
  size?: number;
  /** badge = cakram putih + cincin (aman di latar gelap); plain = tanpa cakram */
  variant?: 'badge' | 'plain';
  className?: string;
  priority?: boolean;
};

/**
 * Logo resmi SMP Laboratorium UM Kota Malang.
 *
 * Berkas `logo.png` berlatar abu terang opak (bukan transparan), sehingga di
 * latar gelap akan tampak sebagai kotak. Varian `badge` menempatkannya di
 * cakram putih bulat dengan cincin tipis supaya rapi di sidebar putih maupun
 * halaman login gelap.
 */
export function SchoolLogo({
  size = 40,
  variant = 'badge',
  className = '',
  priority = false,
}: SchoolLogoProps) {
  const img = (
    <Image
      src="/images/logo.png"
      alt="Logo SMP Laboratorium UM Kota Malang"
      width={size}
      height={size}
      priority={priority}
      sizes={`${size}px`}
      className="h-full w-full rounded-full object-contain"
    />
  );

  if (variant === 'plain') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
        style={{ width: size, height: size }}
      >
        {img}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-[2px] shadow-sm ring-1 ring-slate-200/80 ${className}`}
      style={{ width: size, height: size }}
    >
      {img}
    </span>
  );
}

export default SchoolLogo;

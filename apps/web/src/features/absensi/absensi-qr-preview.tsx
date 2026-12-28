'use client';

import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

export function AbsensiQrVisual({
  code,
  size = 96,
  inactive = false,
}: {
  code: string;
  size?: number;
  inactive?: boolean;
}) {
  return (
    <QRCodeSVG
      value={code}
      size={size}
      level="M"
      marginSize={4}
      role="img"
      aria-label={`Kode QR ${code}`}
      className={inactive ? 'opacity-50' : undefined}
    />
  );
}

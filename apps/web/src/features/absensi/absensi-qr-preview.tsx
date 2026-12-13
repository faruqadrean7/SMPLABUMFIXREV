'use client';

import React, { useMemo } from 'react';

const MATRIX_SIZE = 21;

function isFinderCell(row: number, col: number): boolean | null {
  const anchors = [
    [0, 0],
    [0, MATRIX_SIZE - 7],
    [MATRIX_SIZE - 7, 0],
  ];

  for (const [r0, c0] of anchors) {
    const dr = row - r0;
    const dc = col - c0;
    if (dr >= 0 && dr < 7 && dc >= 0 && dc < 7) {
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
      return false;
    }
    // Quiet separator around finder
    if (dr >= -1 && dr <= 7 && dc >= -1 && dc <= 7) {
      return false;
    }
  }

  return null;
}

function buildMatrix(seedText: string): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const grid: boolean[][] = [];
  for (let r = 0; r < MATRIX_SIZE; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < MATRIX_SIZE; c++) {
      const finder = isFinderCell(r, c);
      if (finder !== null) {
        row.push(finder);
        continue;
      }
      if (r === 6 || c === 6) {
        row.push((r + c) % 2 === 0);
        continue;
      }
      const mix = Math.imul(hash ^ (r * 31 + c * 17), 2246822519);
      row.push(((mix >>> 13) & 1) === 1);
    }
    grid.push(row);
  }
  return grid;
}

export function AbsensiQrVisual({
  code,
  size = 96,
  inactive = false,
}: {
  code: string;
  size?: number;
  inactive?: boolean;
}) {
  const matrix = useMemo(() => buildMatrix(code), [code]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${MATRIX_SIZE} ${MATRIX_SIZE}`}
      role="img"
      aria-label={`Kode QR ${code}`}
      className={`rounded-md border bg-white p-1.5 ${inactive ? 'opacity-45 grayscale' : 'border-blue-200 shadow-xs'}`}
    >
      <rect x={0} y={0} width={MATRIX_SIZE} height={MATRIX_SIZE} fill="#ffffff" />
      {matrix.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" />
          ) : null
        )
      )}
    </svg>
  );
}

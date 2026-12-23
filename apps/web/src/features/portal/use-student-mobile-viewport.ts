'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 1023px)';
function subscribe(callback: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
const getSnapshot = () => window.matchMedia(QUERY).matches;
const getServerSnapshot = () => false;

/** Match the shell breakpoint without rendering duplicate interactive content. */
export function useStudentMobileViewport() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

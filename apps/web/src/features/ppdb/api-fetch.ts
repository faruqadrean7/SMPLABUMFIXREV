'use client';

import { tokenStorage } from '@/lib/auth/token-storage';

/**
 * Fetch ke API PPDB dengan Bearer token dari sessionStorage plus cookie HttpOnly.
 * Endpoint PPDB memakai auth:sanctum, sehingga header Authorization wajib ikut —
 * `credentials: 'include'` saja tidak cukup.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = tokenStorage.getAccessToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((init.headers as Record<string, string>) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  return fetch(path, { ...init, credentials: 'include', headers });
}

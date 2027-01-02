'use client';

import { tokenStorage } from '@/lib/auth/token-storage';

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const refreshToken = tokenStorage.getRefreshToken();
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });
      if (!res.ok) {
        return null;
      }
      const json = (await res.json().catch(() => null)) as {
        data?: {
          tokens?: { accessToken?: string; refreshToken?: string };
          accessToken?: string;
        };
      } | null;
      const newAccess = json?.data?.tokens?.accessToken ?? json?.data?.accessToken ?? null;
      const newRefresh = json?.data?.tokens?.refreshToken ?? null;
      if (newAccess) {
        tokenStorage.setAccessToken(newAccess);
      }
      if (newRefresh) {
        tokenStorage.setRefreshToken(newRefresh);
      }
      return newAccess;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Fetch ke API PPDB dengan Bearer token dari sessionStorage plus cookie HttpOnly,
 * disertai refresh otomatis ketika access token 15 menit kedaluwarsa (401)
 * agar pengisian form daftar ulang tidak gagal saat dikirim.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const buildHeaders = (accessToken: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...((init.headers as Record<string, string>) ?? {}),
    };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return headers;
  };

  const firstRes = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: buildHeaders(tokenStorage.getAccessToken()),
  });

  if (firstRes.status !== 401) {
    return firstRes;
  }

  const nextToken = await refreshAccessToken();
  if (!nextToken) {
    return firstRes;
  }

  return fetch(path, {
    ...init,
    credentials: 'include',
    headers: buildHeaders(nextToken),
  });
}

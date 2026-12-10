const rawApiUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '') || '';

export const API_BASE_URL = rawApiUrl;

export function getWebSocketBaseUrl(): string {
  if (rawApiUrl) {
    return rawApiUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}`;
}

// Lokalnie: proxy Vite (/api -> localhost:3000). Po deployu: adres serwera z VITE_API_URL.
export const API_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '');

export const apiUrl = (path: string) => `${API_URL}${path}`;

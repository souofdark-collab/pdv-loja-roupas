// Wrapper tipado para emissão de NFC-e (rota electron/api/routes/nfce.js).
import { apiPost } from './client';

export function emitirNfce<T = unknown>(body: unknown): Promise<T> {
  return apiPost<T>('/api/nfce/emitir', body);
}

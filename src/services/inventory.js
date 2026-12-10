import { auth } from '../firebase.js';
const CONFIGURED_API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
const API_BASE = import.meta.env.DEV ? '' : CONFIGURED_API_BASE;
export async function inventoryRequest(action, payload = {}) {
  if (!auth.currentUser) throw new Error('La sesión expiró');
  if (!import.meta.env.DEV && !API_BASE) throw new Error('Falta VITE_API_BASE');
  const token = await auth.currentUser.getIdToken();
  const response = await fetch(`${API_BASE}/api/inventory`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, ...payload }) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) throw new Error(data.error || `Error HTTP ${response.status}`);
  return data;
}

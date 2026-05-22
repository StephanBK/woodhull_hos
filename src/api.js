// API base for the standalone Hospital site.
//
// This is the single line that "connects" this site to the main app:
// both talk to the SAME backend, so they read and write the SAME database.
// When this site flags a room, the main app sees it — and vice versa.
//
// The base can be overridden with a VITE_API_BASE env var (see .env.example);
// if unset it defaults to the production Railway backend.
const BASE =
  import.meta.env.VITE_API_BASE ||
  'https://woodhull-scheduler-production.up.railway.app'

async function get(path) {
  const r = await fetch(BASE + path)
  if (!r.ok) throw new Error(`${r.status} ${r.statusText} on ${path}`)
  return r.json()
}

async function post(path, body) {
  const r = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) {
    let detail = `${r.status} ${r.statusText}`
    try { const j = await r.json(); detail = j.detail || detail } catch {}
    throw new Error(detail)
  }
  return r.json()
}

async function del(path) {
  const r = await fetch(BASE + path, { method: 'DELETE' })
  if (!r.ok) throw new Error(`${r.status} ${r.statusText} on ${path}`)
  return r.json()
}

export const api = {
  // The base URL, exposed so the UI can show which backend it is talking to.
  base: BASE,

  config:           () => get('/api/config'),
  hospitalSchedule: () => get('/api/schedule/hospital'),
  hospitalFloorplan:() => get('/api/floorplan/hospital'),

  // --- Unavailability marks (the "flag" queue) ---
  marks:      (status) =>
    get('/api/unavailability' + (status ? `?status=${status}` : '')),
  cancelMark: (id) => del(`/api/unavailability/${id}`),

  // --- Hospital room replacement (flag-and-swap) ---
  suggestReplacements: (room, day) =>
    get(`/api/replace/suggest?room=${encodeURIComponent(room)}&day=${day}`),
  executeReplacement: (body) => post('/api/replace/execute', body),
}

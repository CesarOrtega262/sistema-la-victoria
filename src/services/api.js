const BASE = '/api/v1'

// ── Núcleo del cliente HTTP ────────────────────────────────────────────────────

async function request(method, path, body, token, isForm = false) {
  const headers = {}
  const stored  = token || localStorage.getItem('mlv_advisor_token')
  if (stored)   headers['Authorization'] = `Bearer ${stored}`
  if (!isForm && body) headers['Content-Type'] = 'application/json'

  const res  = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = data.error || data.message || `Error ${res.status}`
    throw Object.assign(new Error(msg), { status: res.status, data })
  }
  return data
}

const get  = (path, token)        => request('GET',  path, null, token)
const post = (path, body, token)  => request('POST', path, body, token)
const form = (path, fd)           => request('POST', path, fd,   null, true)

// ── Autenticación ─────────────────────────────────────────────────────────────

export const auth = {
  login:   (email, password) => post('/auth/login', { email, password }),
  logout:  ()                => localStorage.removeItem('mlv_advisor_token'),
  getToken: ()               => localStorage.getItem('mlv_advisor_token'),
  setToken: (t)              => localStorage.setItem('mlv_advisor_token', t),
}

// ── Back-Office (asesor) ──────────────────────────────────────────────────────

export const advisor = {
  getBankAccounts: ()            => get('/bank-accounts'),
  createRequest:   (formData)    => form('/requests', formData),
  listRequests:    (params = '') => get(`/requests${params}`),
  getReconcileView: (id)         => get(`/requests/${id}/reconcile`),
  reconcile:       (id, body)    => post(`/requests/${id}/reconcile`, body),
  extractOcr:      (formData)    => form('/ocr', formData),
}

// ── Portal del cliente ────────────────────────────────────────────────────────

export const portal = {
  getPortal:        (token)            => get(`/requests/${token}`),
  initBiometrics:   (token, formData)  => formData ? form(`/requests/${token}/biometrics`, formData) : post(`/requests/${token}/biometrics`),
  confirmBiometrics:(token)            => post(`/requests/${token}/biometrics/confirm`),
  submitPayment:    (token, formData)  => request('POST', `/requests/${token}/payment`, formData, null, true),
  signDocument:     (token, sigBase64) => post(`/requests/${token}/sign`, { signatureBase64: sigBase64 }),
}

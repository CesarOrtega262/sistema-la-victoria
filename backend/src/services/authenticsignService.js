/**
 * Authenticsing Service — Integración KYC Biométrico y Firma Digital
 *
 * En modo SIMULATE=true (desarrollo/staging), todas las funciones devuelven
 * respuestas realistas sin llamar al endpoint real.
 *
 * Para activar la integración real:
 *   1. Configura AUTHENTICSING_BASE_URL y AUTHENTICSING_API_KEY en .env
 *   2. Cambia AUTHENTICSING_SIMULATE=false
 *
 * Flujo completo:
 *   uploadReferenceId → createBiometricSession → pollSession → signDocument → createCryptoStamp
 */

const axios   = require('axios')
const fs      = require('fs')
const FormData = require('form-data')
const crypto  = require('crypto')
const logger  = require('../config/logger')
const { authenticsing } = require('../config/env')

const http = axios.create({
  baseURL: authenticsing.baseUrl,
  timeout: 30_000,
  headers: {
    'X-API-Key':    authenticsing.apiKey,
    'X-Partner-Id': 'MOTORES_LA_VICTORIA',
  },
})

// ─── 1. Cargar foto de referencia del ID al sistema de Authenticsing ──────────

/**
 * Sube la imagen del documento de identidad del cliente al IDP de Authenticsing.
 * Esta imagen se convierte en la foto de referencia para el match biométrico posterior.
 *
 * @param {string}  idDocumentPath - Ruta al archivo de imagen del ID
 * @param {string}  cedula         - Cédula del cliente (referencia)
 * @returns {Promise<{referenceId: string, faceExtracted: boolean}>}
 */
async function uploadReferenceId(idDocumentPath, cedula) {
  if (authenticsing.simulate) {
    logger.debug('Authenticsing SIMULATE: uploadReferenceId', { cedula })
    return {
      referenceId:   `ref-${crypto.randomUUID()}`,
      faceExtracted: true,
      provider:      'SIMULATE',
    }
  }

  // ── Llamada real ──────────────────────────────────────────────────────────
  // POST /idp/references
  // multipart/form-data: idDocument (file), cedula (string)
  const form = new FormData()
  form.append('idDocument', fs.createReadStream(idDocumentPath))
  form.append('cedula', cedula)
  form.append('country', 'VE')

  const { data } = await http.post('/idp/references', form, {
    headers: form.getHeaders(),
  })

  logger.info('Authenticsing: referencia ID cargada', { referenceId: data.referenceId })
  return data
}

// ─── 2. Crear sesión de verificación biométrica (Liveness Check) ─────────────

/**
 * Crea una sesión de prueba de vida activa/pasiva en Authenticsing.
 * El cliente recibe la URL de la sesión para completar el KYC en su móvil.
 *
 * @param {string} referenceId - ID de la referencia subida en uploadReferenceId
 * @param {Object} config
 * @param {string} config.requestToken - Token de la solicitud (para webhook callback)
 * @param {string} config.livenessMode - "ACTIVE" | "PASSIVE"
 * @returns {Promise<{sessionId: string, livenessUrl: string, expiresAt: string}>}
 */
async function createBiometricSession(referenceId, { requestToken, livenessMode = 'ACTIVE' }) {
  if (authenticsing.simulate) {
    logger.debug('Authenticsing SIMULATE: createBiometricSession', { referenceId })
    return {
      sessionId:   `ses-${crypto.randomUUID()}`,
      livenessUrl: `https://kyc.authenticsing.com/session/SIMULATE_${requestToken}`,
      expiresAt:   new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      provider:    'SIMULATE',
    }
  }

  // ── Llamada real ──────────────────────────────────────────────────────────
  // POST /kyc/sessions
  const { data } = await http.post('/kyc/sessions', {
    referenceId,
    livenessMode,
    callbackUrl: `${process.env.BASE_URL}/api/v1/webhooks/biometric`,
    metadata:    { requestToken },
    locale:      'es-VE',
    maxAttempts: 3,
  })

  logger.info('Authenticsing: sesión biométrica creada', { sessionId: data.sessionId })
  return data
}

// ─── 3. Consultar resultado de la sesión biométrica ──────────────────────────

/**
 * Consulta el estado de una sesión biométrica.
 * Útil para polling o procesamiento tras webhook.
 *
 * @param {string} sessionId
 * @returns {Promise<{status: "PENDING"|"PASSED"|"FAILED", matchScore: number, liveness: boolean}>}
 */
async function pollBiometricSession(sessionId) {
  if (authenticsing.simulate) {
    // Simula un resultado exitoso después de la "verificación"
    return {
      status:     'PASSED',
      matchScore: 0.97,
      liveness:   true,
      provider:   'SIMULATE',
    }
  }

  // ── Llamada real ──────────────────────────────────────────────────────────
  // GET /kyc/sessions/:sessionId
  const { data } = await http.get(`/kyc/sessions/${sessionId}`)
  logger.info('Authenticsing: resultado sesión biométrica', { sessionId, status: data.status })
  return data
}

// ─── 4. Firmar documento PDF con firma digital ────────────────────────────────

/**
 * Aplica la firma digital del cliente sobre el PDF generado.
 * Autentica la firma con la identidad biométrica verificada.
 *
 * @param {Buffer} pdfBuffer       - PDF generado sin firmar
 * @param {Object} signerData
 * @param {string} signerData.fullName   - Nombre del firmante
 * @param {string} signerData.cedula     - Cédula del firmante
 * @param {string} signerData.sessionId  - ID de sesión biométrica validada
 * @param {string} signerData.signatureBase64 - Firma manuscrita como PNG base64
 * @returns {Promise<{signedPdfBuffer: Buffer, signatureId: string}>}
 */
async function signDocument(pdfBuffer, signerData) {
  if (authenticsing.simulate) {
    logger.debug('Authenticsing SIMULATE: signDocument', { cedula: signerData.cedula })
    return {
      signedPdfBuffer: pdfBuffer,   // En simulación devolvemos el mismo PDF
      signatureId:     `sig-${crypto.randomUUID()}`,
      provider:        'SIMULATE',
    }
  }

  // ── Llamada real ──────────────────────────────────────────────────────────
  // POST /sign/documents
  const form = new FormData()
  form.append('document', pdfBuffer, { filename: 'documento.pdf', contentType: 'application/pdf' })
  form.append('signerName',       signerData.fullName)
  form.append('signerCedula',     signerData.cedula)
  form.append('biometricSession', signerData.sessionId)
  form.append('signatureImage',   signerData.signatureBase64)
  form.append('reason',           'Declaración de Abono - Motores La Victoria')
  form.append('location',         'Venezuela')

  const { data } = await http.post('/sign/documents', form, {
    headers:      form.getHeaders(),
    responseType: 'arraybuffer',
  })

  const signedPdfBuffer = Buffer.from(data)
  const signatureId     = http.defaults.headers['X-Signature-Id'] ?? `sig-${Date.now()}`

  logger.info('Authenticsing: documento firmado', { signatureId })
  return { signedPdfBuffer, signatureId }
}

// ─── 5. Crear estampa criptográfica con sello de tiempo ──────────────────────

/**
 * Agrega un sello criptográfico (timestamp) al PDF firmado.
 * Produce el hash SHA-256 y el sello RFC 3161 de Authenticsing.
 *
 * @param {Buffer} signedPdfBuffer - PDF ya firmado
 * @returns {Promise<{cryptoStamp: string, tsaTimestamp: string}>}
 */
async function createCryptoStamp(signedPdfBuffer) {
  const sha256 = crypto.createHash('sha256').update(signedPdfBuffer).digest('hex')

  if (authenticsing.simulate) {
    logger.debug('Authenticsing SIMULATE: createCryptoStamp')
    return {
      cryptoStamp:  `MLVCA-${sha256.slice(0, 16).toUpperCase()}-${Date.now()}`,
      tsaTimestamp: new Date().toISOString(),
      sha256,
      provider:     'SIMULATE',
    }
  }

  // ── Llamada real ──────────────────────────────────────────────────────────
  // POST /sign/timestamps
  const { data } = await http.post('/sign/timestamps', {
    documentHash: sha256,
    algorithm:    'SHA256',
  })

  logger.info('Authenticsing: estampa criptográfica creada', { stamp: data.cryptoStamp })
  return { ...data, sha256 }
}

module.exports = {
  uploadReferenceId,
  createBiometricSession,
  pollBiometricSession,
  signDocument,
  createCryptoStamp,
}

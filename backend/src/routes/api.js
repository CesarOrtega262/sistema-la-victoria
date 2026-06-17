const express = require('express')
const router  = express.Router()

const fs     = require('fs')
const os     = require('os')
const path   = require('path')

const { requireAdvisor }      = require('../middleware/auth')
const { validateRequestToken } = require('../middleware/validateToken')
const { uploadIdentity, uploadVoucher, uploadOcr, uploadSelfie } = require('../middleware/upload')
const ocrService = require('../services/ocrService')

const requestCtrl    = require('../controllers/requestController')
const biometricCtrl  = require('../controllers/biometricController')
const paymentCtrl    = require('../controllers/paymentController')
const signCtrl       = require('../controllers/signController')
const reconcileCtrl  = require('../controllers/reconcileController')

// ═══════════════════════════════════════════════════════════════════════════════
// Auth
// ═══════════════════════════════════════════════════════════════════════════════

router.post('/auth/login', requestCtrl.login)

// ═══════════════════════════════════════════════════════════════════════════════
// OCR — Extracción de datos de cédula en tiempo real (para autocompletado)
// ═══════════════════════════════════════════════════════════════════════════════

router.post('/ocr', requireAdvisor, uploadOcr, async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo.' })

    const ext     = path.extname(req.file.originalname).toLowerCase() || '.jpg'
    const tmpPath = path.join(os.tmpdir(), `ocr_${Date.now()}${ext}`)
    fs.writeFileSync(tmpPath, req.file.buffer)

    try {
      const data = await ocrService.extractIdData(tmpPath)
      res.json({ data })
    } finally {
      fs.unlink(tmpPath, () => {})
    }
  } catch (err) {
    next(err)
  }
})

// ═══════════════════════════════════════════════════════════════════════════════
// Catálogo de cuentas bancarias (público para asesor autenticado)
// ═══════════════════════════════════════════════════════════════════════════════

router.get('/bank-accounts', requireAdvisor, requestCtrl.listBankAccounts)

// ═══════════════════════════════════════════════════════════════════════════════
// Solicitudes — Back-Office (requiere JWT de asesor)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * POST /api/v1/requests
 * Crea solicitud + sube documento de identidad (multipart/form-data)
 * Lanza OCR en background + envía email con enlace al cliente
 */
router.post(
  '/requests',
  requireAdvisor,
  uploadIdentity,
  requestCtrl.createRequestValidation,
  requestCtrl.createRequest
)

/**
 * GET /api/v1/requests
 * Lista solicitudes del asesor con paginación y filtro de estado
 */
router.get('/requests', requireAdvisor, requestCtrl.listRequests)

/**
 * GET  /api/v1/requests/:id/reconcile  — Vista de conciliación
 * POST /api/v1/requests/:id/reconcile  — Confirmar fondos
 */
router.get( '/requests/:id/reconcile', requireAdvisor, reconcileCtrl.getReconcileView)
router.post('/requests/:id/reconcile', requireAdvisor, reconcileCtrl.reconcileRequest)

// ═══════════════════════════════════════════════════════════════════════════════
// Portal del cliente (autenticado por token de URL)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * GET /api/v1/requests/:token
 * Cliente carga su portal — devuelve datos públicos (SIN número de cuenta completo)
 */
router.get('/requests/:token', validateRequestToken, requestCtrl.getRequestByToken)

/**
 * POST /api/v1/requests/:token/biometrics
 * Cliente envía selfie (campo "selfie") → face-service valida liveness → PASSED/FAILED
 * El campo selfie es opcional: sin él el backend aprueba en modo demo.
 */
router.post('/requests/:token/biometrics', validateRequestToken, uploadSelfie, biometricCtrl.initBiometrics)

/**
 * POST /api/v1/requests/:token/biometrics/confirm
 * Confirma resultado de la sesión biométrica (polling o webhook)
 */
router.post('/requests/:token/biometrics/confirm', validateRequestToken, biometricCtrl.confirmBiometrics)

/**
 * POST /api/v1/requests/:token/payment
 * Declara pago + sube comprobante (multipart/form-data). Comprobante es OBLIGATORIO.
 */
router.post(
  '/requests/:token/payment',
  validateRequestToken,
  uploadVoucher,
  paymentCtrl.paymentValidation,
  paymentCtrl.submitPayment
)

/**
 * POST /api/v1/requests/:token/sign
 * Genera PDF + firma digital + estampa criptográfica + notifica al asesor
 */
router.post(
  '/requests/:token/sign',
  validateRequestToken,
  signCtrl.signValidation,
  signCtrl.signDocument
)

// ═══════════════════════════════════════════════════════════════════════════════
// Webhooks (Authenticsing → backend)
// ═══════════════════════════════════════════════════════════════════════════════

router.post('/webhooks/biometric', async (req, res) => {
  // Authenticsing notifica el resultado de la sesión de forma asíncrona
  const { sessionId, status, requestToken } = req.body
  if (!sessionId || !requestToken) return res.status(400).json({ error: 'Payload inválido.' })

  try {
    const prisma = require('../config/database')
    const request = await prisma.request.findUnique({
      where: { token: requestToken },
      include: { client: true },
    })
    if (!request) return res.status(404).json({ error: 'Solicitud no encontrada.' })

    const newStatus = status === 'PASSED' ? 'PASSED' : 'FAILED'
    await prisma.request.update({
      where: { id: request.id },
      data:  { biometricStatus: newStatus, status: newStatus === 'PASSED' ? 'BIOMETRIC_OK' : request.status },
    })

    if (newStatus === 'PASSED') {
      const kycCacheService = require('../services/kycCacheService')
      await kycCacheService.storeKycCache(request.client.id, sessionId, {})
    }

    res.json({ received: true })
  } catch (err) {
    res.status(500).json({ error: 'Error procesando webhook.' })
  }
})

module.exports = router

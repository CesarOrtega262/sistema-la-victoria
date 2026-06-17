/**
 * Biometric Controller
 * POST /api/v1/requests/:token/biometrics  — Cliente envía selfie, se valida liveness
 * POST /api/v1/requests/:token/biometrics/confirm — Polling / webhook (mantiene compatibilidad)
 *
 * Flujo real (cuando face-service está corriendo en localhost:5000):
 *   Cliente captura selfie → frontend envía multipart → backend llama POST /recognize →
 *   si liveness.label === "real" → PASSED
 *
 * Fallback (si face-service no responde): simula PASSED automáticamente.
 */

const axios                = require('axios')
const FormData             = require('form-data')
const fs                   = require('fs')
const prisma               = require('../config/database')
const kycCacheService      = require('../services/kycCacheService')
const logger               = require('../config/logger')

const FACE_SERVICE_URL = process.env.FACE_SERVICE_URL || 'http://localhost:5000'

// Llama al microservicio Python y devuelve el resultado de liveness
async function callFaceService(filePath, mimeType = 'image/jpeg') {
  const form = new FormData()
  form.append('file', fs.createReadStream(filePath), {
    filename:    'selfie.jpg',
    contentType: mimeType,
  })

  const response = await axios.post(`${FACE_SERVICE_URL}/recognize`, form, {
    headers: form.getHeaders(),
    timeout: 15_000,
  })

  const results = response.data?.results ?? []
  if (results.length === 0) {
    return { passed: false, reason: 'No se detectó ningún rostro en la imagen.' }
  }

  const { liveness, confidence, name } = results[0]
  const isReal = liveness?.label === 'real'

  logger.info('Face service resultado', { liveness, confidence, name })

  return {
    passed:     isReal,
    liveness:   liveness?.label ?? 'unknown',
    confidence: confidence ?? 0,
    reason:     isReal ? 'Prueba de vida superada.' : 'Rostro no real detectado (foto/pantalla).',
  }
}

// ── POST /api/v1/requests/:token/biometrics ────────────────────────────────────

async function initBiometrics(req, res, next) {
  try {
    const { request } = req

    // KYC cache activo → omitir biometría
    if (request.kycCacheUsed) {
      return res.json({
        data: { status: 'BYPASSED', reason: 'Token KYC vigente.', nextStep: 'payment' },
      })
    }

    if (request.biometricStatus === 'PASSED') {
      return res.json({ data: { status: 'PASSED', nextStep: 'payment' } })
    }

    // Selfie enviado por el cliente
    const selfieFile = req.file

    let faceResult = { passed: true, liveness: 'simulate', confidence: 1, reason: 'Modo simulación activo.' }

    if (selfieFile) {
      try {
        faceResult = await callFaceService(selfieFile.path, selfieFile.mimetype)
      } catch (faceErr) {
        logger.warn('Face service no disponible — usando fallback simulado', { error: faceErr.message })
        // Fallback: servicio no corre, aprobamos para no bloquear la demo
        faceResult = { passed: true, liveness: 'fallback', confidence: 1, reason: 'Servicio de reconocimiento no disponible (modo demo).' }
      } finally {
        // Limpiar el selfie temporal
        fs.unlink(selfieFile.path, () => {})
      }
    }

    if (!faceResult.passed) {
      await prisma.request.update({
        where: { id: request.id },
        data:  { biometricStatus: 'FAILED' },
      })
      await prisma.auditLog.create({
        data: {
          requestId: request.id,
          action:    'BIOMETRIC_FAILED',
          actor:     'client',
          dataJson:  JSON.stringify(faceResult),
          ip:        req.ip,
        },
      })
      return res.status(422).json({
        error: faceResult.reason,
        data:  { status: 'FAILED', liveness: faceResult.liveness },
      })
    }

    // ── PASSED: guardar KYC cache y actualizar solicitud ──────────────────────
    const ocrData = request.ocrResultJson ? JSON.parse(request.ocrResultJson) : {}
    await kycCacheService.storeKycCache(request.client.id, `face-${Date.now()}`, ocrData)

    await prisma.request.update({
      where: { id: request.id },
      data:  { biometricStatus: 'PASSED', status: 'BIOMETRIC_OK', biometricSessionId: `face-${Date.now()}` },
    })

    await prisma.auditLog.create({
      data: {
        requestId: request.id,
        action:    'BIOMETRIC_PASSED',
        actor:     'client',
        dataJson:  JSON.stringify(faceResult),
        ip:        req.ip,
      },
    })

    logger.info('Biometría aprobada', { requestId: request.id, ...faceResult })

    return res.json({
      data: {
        status:     'PASSED',
        liveness:   faceResult.liveness,
        confidence: faceResult.confidence,
        nextStep:   'payment',
      },
    })
  } catch (err) {
    next(err)
  }
}

// ── POST /api/v1/requests/:token/biometrics/confirm ───────────────────────────
// Mantiene compatibilidad con el polling anterior; ahora simplemente confirma el estado.

async function confirmBiometrics(req, res, next) {
  try {
    const { request } = req

    if (request.biometricStatus === 'PASSED') {
      return res.json({ data: { status: 'PASSED', nextStep: 'payment' } })
    }

    if (request.biometricStatus === 'FAILED') {
      return res.status(422).json({
        error: 'Verificación biométrica fallida.',
        data:  { status: 'FAILED' },
      })
    }

    res.json({ data: { status: request.biometricStatus ?? 'PENDING' } })
  } catch (err) {
    next(err)
  }
}

module.exports = { initBiometrics, confirmBiometrics }

/**
 * Sign Controller
 * POST /api/v1/requests/:token/sign
 *
 * Flujo de un solo paso:
 *  1. Valida que biometría y pago estén completos
 *  2. Inyecta todos los datos en la plantilla dinámica (A o B)
 *  3. Genera el PDF final con PDFKit
 *  4. Aplica firma digital + estampa criptográfica via Authenticsing
 *  5. Guarda el PDF firmado en disco
 *  6. Notifica al asesor por email
 *  7. Devuelve URL de descarga del PDF
 */

const path                 = require('path')
const fs                   = require('fs')
const { body, validationResult } = require('express-validator')
const prisma               = require('../config/database')
const authenticsignService = require('../services/authenticsignService')
const pdfService           = require('../services/pdfService')
const mailService          = require('../services/mailService')
const logger               = require('../config/logger')

const signValidation = [
  body('signatureBase64')
    .notEmpty().withMessage('La firma es requerida.')
    .matches(/^data:image\/png;base64,/).withMessage('La firma debe ser una imagen PNG en base64.'),
]

async function signDocument(req, res, next) {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() })
    }

    const { request } = req

    // ── Validar pre-condiciones ────────────────────────────────────────────────
    if (request.status === 'SIGNED') {
      return res.json({
        success: true,
        data: {
          status:        'SIGNED',
          signedPdfUrl:  buildPdfUrl(request.signedPdfPath),
          cryptoStamp:   request.cryptoStamp,
          signedAt:      request.signedAt,
        },
      })
    }

    if (request.status !== 'PAYMENT_SUBMITTED') {
      return res.status(409).json({
        error: `No se puede firmar en el estado actual: ${request.status}. Complete el pago primero.`,
      })
    }

    if (!request.payment) {
      return res.status(400).json({ error: 'No se encontró la declaración de pago.' })
    }

    const { signatureBase64 } = req.body
    const ba = request.bankAccount

    // ── Datos compartidos para la plantilla ───────────────────────────────────
    const pdfData = {
      token:           request.token,
      clientName:      request.client.fullName,
      cedula:          request.client.cedula,
      residencyType:   request.client.residencyType,
      vehicleModel:    request.vehicleModel,
      vehicleDetails:  request.vehicleDetails,
      agreedAmountUsd: request.agreedAmountUsd,
      bankName:        ba.bankName,
      accountType:     ba.accountType,
      accountNumber:   ba.fullNumber,
      bankOrigin:      request.payment.bankOrigin,
      referenceNumber: request.payment.referenceNumber,
      transactionDate: request.payment.transactionDate,
      declaredAmount:  request.payment.declaredAmount,
      signatureBase64,
    }

    // ── Generación del PDF según plantilla ────────────────────────────────────
    logger.info('Generando PDF', { token: request.token, templateType: request.templateType })

    let pdfBuffer
    if (request.templateType === 'CARTA_TERCERO_V1') {
      pdfBuffer = await pdfService.generateCartaTercero(pdfData)
    } else {
      pdfBuffer = await pdfService.generateFichaAbono(pdfData)
    }

    // ── Firma digital + estampa criptográfica ─────────────────────────────────
    const { signedPdfBuffer } = await authenticsignService.signDocument(pdfBuffer, {
      fullName:        request.client.fullName,
      cedula:          request.client.cedula,
      sessionId:       request.biometricSessionId ?? 'CACHE',
      signatureBase64,
    })

    const { cryptoStamp, tsaTimestamp } = await authenticsignService.createCryptoStamp(signedPdfBuffer)

    // ── Regenerar PDF con estampa para incrustar en footer ───────────────────
    const finalPdfData = { ...pdfData, cryptoStamp }
    const finalBuffer = request.templateType === 'CARTA_TERCERO_V1'
      ? await pdfService.generateCartaTercero(finalPdfData)
      : await pdfService.generateFichaAbono(finalPdfData)

    // ── Guardar PDF en disco ──────────────────────────────────────────────────
    const pdfFilename = `${request.token}.pdf`
    const pdfPath     = path.join('uploads', 'signed', pdfFilename)
    fs.writeFileSync(pdfPath, finalBuffer)

    // ── Actualizar registro ───────────────────────────────────────────────────
    const now = new Date()
    await prisma.request.update({
      where: { id: request.id },
      data:  {
        status:        'SIGNED',
        signedPdfPath: pdfPath,
        cryptoStamp,
        signedAt:      now,
      },
    })

    await prisma.auditLog.create({
      data: {
        requestId: request.id,
        action:    'SIGNED',
        actor:     'client',
        dataJson:  JSON.stringify({ cryptoStamp, tsaTimestamp }),
        ip:        req.ip,
      },
    })

    logger.info('Documento firmado y sellado', { requestId: request.id, cryptoStamp })

    const signedPdfUrl = buildPdfUrl(pdfPath)

    // ── Responder ─────────────────────────────────────────────────────────────
    res.json({
      success: true,
      data: {
        status:       'SIGNED',
        signedPdfUrl,
        cryptoStamp,
        tsaTimestamp,
        signedAt:     now,
      },
    })

    // ── Notificar al asesor en segundo plano ──────────────────────────────────
    setImmediate(async () => {
      try {
        await mailService.sendAdvisorSignedNotification({
          advisorEmail: request.advisor.email,
          advisorName:  request.advisor.name,
          clientName:   request.client.fullName,
          requestToken: request.token,
          vehicleModel: request.vehicleModel,
        })
      } catch (err) {
        logger.error('Error al notificar al asesor', { error: err.message })
      }
    })

  } catch (err) {
    next(err)
  }
}

function buildPdfUrl(filePath) {
  if (!filePath) return null
  const filename = path.basename(filePath)
  return `${process.env.BASE_URL}/files/signed/${filename}`
}

module.exports = { signDocument, signValidation }

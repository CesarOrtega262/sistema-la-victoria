/**
 * Reconcile Controller
 * GET  /api/v1/requests/:id/reconcile — Asesor ve la ficha firmada completa
 * POST /api/v1/requests/:id/reconcile — Asesor confirma fondos y cierra la operación
 */

const path   = require('path')
const prisma = require('../config/database')
const mailService = require('../services/mailService')
const logger = require('../config/logger')

// ── GET /api/v1/requests/:id/reconcile ────────────────────────────────────────

async function getReconcileView(req, res, next) {
  try {
    const request = await prisma.request.findUnique({
      where:   { id: req.params.id },
      include: { client: true, bankAccount: true, advisor: true, payment: true },
    })

    if (!request) return res.status(404).json({ error: 'Solicitud no encontrada.' })

    // Sólo el asesor dueño puede ver la ficha
    if (request.advisorId !== req.advisor.id) {
      return res.status(403).json({ error: 'No tienes acceso a esta solicitud.' })
    }

    if (request.status !== 'SIGNED' && request.status !== 'RECONCILED') {
      return res.status(409).json({
        error: `La solicitud debe estar firmada antes de conciliar. Estado actual: ${request.status}`,
      })
    }

    const signedPdfUrl = request.signedPdfPath
      ? `${process.env.BASE_URL}/files/signed/${path.basename(request.signedPdfPath)}`
      : null

    const voucherUrl = request.payment?.voucherPath
      ? `${process.env.BASE_URL}/files/vouchers/${path.basename(request.payment.voucherPath)}`
      : null

    res.json({
      data: {
        id:              request.id,
        token:           request.token,
        status:          request.status,
        clientName:      request.client.fullName,
        cedula:          request.client.cedula,
        vehicleModel:    request.vehicleModel,
        agreedAmountUsd: request.agreedAmountUsd,
        templateType:    request.templateType,
        transactionType: request.transactionType,
        cryptoStamp:     request.cryptoStamp,
        signedAt:        request.signedAt,
        reconciledAt:    request.reconciledAt,
        advisorNotes:    request.advisorNotes,
        bankAccount: {
          bankName:    request.bankAccount.bankName,
          accountType: request.bankAccount.accountType,
          fullNumber:  request.bankAccount.fullNumber,  // El asesor sí puede ver el número completo
          beneficiary: request.bankAccount.beneficiary,
        },
        payment: request.payment ? {
          bankOrigin:      request.payment.bankOrigin,
          referenceNumber: request.payment.referenceNumber,
          transactionDate: request.payment.transactionDate,
          declaredAmount:  request.payment.declaredAmount,
          voucherUrl,
        } : null,
        signedPdfUrl,
      },
    })
  } catch (err) {
    next(err)
  }
}

// ── POST /api/v1/requests/:id/reconcile ───────────────────────────────────────

async function reconcileRequest(req, res, next) {
  try {
    const { fundsConfirmed, advisorNotes } = req.body

    if (fundsConfirmed !== true) {
      return res.status(400).json({ error: 'Debes confirmar explícitamente que los fondos fueron recibidos.' })
    }

    const request = await prisma.request.findUnique({
      where:   { id: req.params.id },
      include: { client: true, advisor: true },
    })

    if (!request)                             return res.status(404).json({ error: 'Solicitud no encontrada.' })
    if (request.advisorId !== req.advisor.id) return res.status(403).json({ error: 'Sin acceso.' })
    if (request.status !== 'SIGNED')          return res.status(409).json({ error: `Estado inválido: ${request.status}` })

    const now = new Date()
    await prisma.request.update({
      where: { id: request.id },
      data:  { status: 'RECONCILED', reconciledAt: now, advisorNotes: advisorNotes ?? null },
    })

    await prisma.auditLog.create({
      data: {
        requestId: request.id,
        action:    'RECONCILED',
        actor:     req.advisor.id,
        dataJson:  JSON.stringify({ fundsConfirmed, advisorNotes }),
        ip:        req.ip,
      },
    })

    logger.info('Solicitud conciliada', { requestId: request.id, advisor: req.advisor.email })

    res.json({
      success: true,
      data:    { status: 'RECONCILED', reconciledAt: now },
    })

    setImmediate(async () => {
      try {
        await mailService.sendReconciliationAlert({
          advisorEmail: request.advisor.email,
          requestToken: request.token,
          clientName:   request.client.fullName,
          status:       'RECONCILED',
        })
      } catch (err) {
        logger.error('Error al enviar alerta de conciliación', { error: err.message })
      }
    })

  } catch (err) {
    next(err)
  }
}

module.exports = { getReconcileView, reconcileRequest }

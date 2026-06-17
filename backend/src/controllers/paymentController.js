/**
 * Payment Controller
 * POST /api/v1/requests/:token/payment
 *
 * Registra la declaración de pago del cliente.
 * Bloquea el avance si el comprobante no está adjunto.
 */

const { body, validationResult } = require('express-validator')
const prisma  = require('../config/database')
const logger  = require('../config/logger')

const paymentValidation = [
  body('bankOrigin').trim().notEmpty().withMessage('Banco de origen requerido.'),
  body('referenceNumber').trim().notEmpty().withMessage('Número de referencia requerido.'),
  body('transactionDate').isISO8601().withMessage('Fecha de transacción inválida (use YYYY-MM-DD).'),
  body('declaredAmount').isFloat({ gt: 0 }).withMessage('El monto declarado debe ser mayor a 0.'),
]

async function submitPayment(req, res, next) {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() })
    }

    const { request } = req

    // ── Validar estado de la solicitud ────────────────────────────────────────
    if (!['BIOMETRIC_OK', 'PENDING'].includes(request.status)) {
      const statusMessages = {
        PAYMENT_SUBMITTED: 'El pago ya fue declarado.',
        SIGNED:            'La solicitud ya fue firmada.',
        RECONCILED:        'La solicitud ya fue conciliada.',
      }
      return res.status(409).json({
        error: statusMessages[request.status] ?? `Estado inválido: ${request.status}`,
      })
    }

    // ── VALIDACIÓN CRÍTICA: comprobante obligatorio ────────────────────────────
    if (!req.file) {
      return res.status(400).json({
        error: 'El comprobante de pago es obligatorio. Adjunta una imagen o PDF de tu transferencia.',
        field: 'voucher',
      })
    }

    const {
      bankOrigin, accountOrigin, referenceNumber, transactionDate, declaredAmount,
    } = req.body

    // ── Upsert del registro de pago ───────────────────────────────────────────
    const payment = await prisma.paymentDeclaration.upsert({
      where:  { requestId: request.id },
      update: {
        bankOrigin,
        accountOrigin:   accountOrigin ?? null,
        referenceNumber,
        transactionDate,
        declaredAmount:  parseFloat(declaredAmount),
        voucherPath:     req.file.path,
      },
      create: {
        requestId:       request.id,
        bankOrigin,
        accountOrigin:   accountOrigin ?? null,
        referenceNumber,
        transactionDate,
        declaredAmount:  parseFloat(declaredAmount),
        voucherPath:     req.file.path,
      },
    })

    await prisma.request.update({
      where: { id: request.id },
      data:  { status: 'PAYMENT_SUBMITTED' },
    })

    await prisma.auditLog.create({
      data: {
        requestId: request.id,
        action:    'PAYMENT_SUBMITTED',
        actor:     'client',
        dataJson:  JSON.stringify({ referenceNumber, declaredAmount, bankOrigin }),
        ip:        req.ip,
      },
    })

    logger.info('Pago declarado', {
      requestId:       request.id,
      referenceNumber,
      declaredAmount:  parseFloat(declaredAmount),
    })

    res.status(201).json({
      success: true,
      data: {
        paymentId:       payment.id,
        referenceNumber: payment.referenceNumber,
        declaredAmount:  payment.declaredAmount,
        status:          'PAYMENT_SUBMITTED',
        nextStep:        'sign',
      },
    })
  } catch (err) {
    next(err)
  }
}

module.exports = { submitPayment, paymentValidation }

/**
 * Request Controller
 * POST /api/v1/requests          — Asesor crea solicitud
 * GET  /api/v1/requests          — Asesor lista solicitudes
 * GET  /api/v1/requests/:token   — Cliente carga portal
 * POST /api/v1/auth/login        — Asesor hace login
 */

const { v4: uuidv4 }   = require('uuid')
const bcrypt            = require('bcryptjs')
const jwt               = require('jsonwebtoken')
const { body, validationResult } = require('express-validator')
const prisma            = require('../config/database')
const ocrService        = require('../services/ocrService')
const kycCacheService   = require('../services/kycCacheService')
const mailService       = require('../services/mailService')
const logger            = require('../config/logger')
const { jwt: jwtCfg, clientPortalUrl, requestTokenHours } = require('../config/env')

// ── Validaciones ───────────────────────────────────────────────────────────────

const createRequestValidation = [
  body('clientName').trim().notEmpty().withMessage('Nombre del cliente requerido.'),
  body('cedula').trim().notEmpty().withMessage('Cédula o RIF requerido.'),
  body('email').isEmail().withMessage('Correo electrónico inválido.'),
  body('residencyType').isIn(['DOMICILIADO', 'NO_DOMICILIADO', 'EXTRANJERO']).withMessage('Tipo de residencia inválido.'),
  body('vehicleModel').trim().notEmpty().withMessage('Modelo del vehículo requerido.'),
  body('agreedAmountUsd').isFloat({ gt: 0 }).withMessage('El monto debe ser mayor a 0.'),
  body('bankAccountId').notEmpty().withMessage('Cuenta bancaria destino requerida.'),
  body('transactionType').isIn(['TITULAR', 'TERCERO']).withMessage('Tipo de transacción inválido.'),
]

// ── Login del asesor ───────────────────────────────────────────────────────────

async function login(req, res, next) {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ error: 'Email y contraseña requeridos.' })
    }

    const advisor = await prisma.advisor.findUnique({ where: { email } })
    if (!advisor || !(await bcrypt.compare(password, advisor.password))) {
      return res.status(401).json({ error: 'Credenciales inválidas.' })
    }
    if (!advisor.isActive) {
      return res.status(403).json({ error: 'Cuenta desactivada.' })
    }

    const token = jwt.sign({ sub: advisor.id, role: 'advisor' }, jwtCfg.secret, { expiresIn: jwtCfg.expiresIn })

    res.json({
      token,
      advisor: { id: advisor.id, name: advisor.name, email: advisor.email },
    })
  } catch (err) {
    next(err)
  }
}

// ── POST /api/v1/requests ──────────────────────────────────────────────────────

async function createRequest(req, res, next) {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() })
    }

    const {
      clientName, cedula, email, residencyType,
      vehicleModel, vehicleDetails, agreedAmountUsd,
      bankAccountId, transactionType,
    } = req.body

    // Verificar que la cuenta bancaria existe
    const bankAccount = await prisma.bankAccount.findUnique({ where: { id: bankAccountId } })
    if (!bankAccount) return res.status(404).json({ error: 'Cuenta bancaria no encontrada.' })

    // ── KYC Cache Check ───────────────────────────────────────────────────────
    const cachedKyc  = await kycCacheService.checkKycCache(cedula)
    const kycCacheHit = !!cachedKyc

    if (kycCacheHit) {
      logger.info('KYC cache hit: omitiendo OCR y biometría', { cedula })
    }

    // ── Crear o recuperar cliente ─────────────────────────────────────────────
    let client = await prisma.client.findUnique({ where: { cedula } })
    if (!client) {
      client = await prisma.client.create({
        data: { fullName: clientName, cedula, email, residencyType },
      })
    } else {
      client = await prisma.client.update({
        where: { cedula },
        data:  { fullName: clientName, email, residencyType },
      })
    }

    // ── Generar token único de enlace ─────────────────────────────────────────
    const token      = uuidv4()
    const expiresAt  = new Date(Date.now() + requestTokenHours * 60 * 60 * 1000)
    const templateType = transactionType === 'TITULAR' ? 'FICHA_ABONO_V1' : 'CARTA_TERCERO_V1'

    // ── Guardar solicitud ─────────────────────────────────────────────────────
    const request = await prisma.request.create({
      data: {
        token,
        transactionType,
        templateType,
        clientId:        client.id,
        advisorId:       req.advisor.id,
        bankAccountId,
        vehicleModel,
        vehicleDetails:  vehicleDetails ?? null,
        agreedAmountUsd: parseFloat(agreedAmountUsd),
        idDocumentPath:  req.file?.path ?? null,
        ocrStatus:       kycCacheHit ? 'DONE' : (req.file ? 'PENDING' : 'SKIPPED'),
        kycCacheUsed:    kycCacheHit,
        ocrResultJson:   kycCacheHit ? cachedKyc.ocrDataJson : null,
        biometricStatus: kycCacheHit ? 'PASSED' : null,
        status:          kycCacheHit ? 'BIOMETRIC_OK' : 'PENDING',
        expiresAt,
      },
      include: { bankAccount: true, client: true },
    })

    // ── Auditoría ─────────────────────────────────────────────────────────────
    await prisma.auditLog.create({
      data: {
        requestId: request.id,
        action:    'REQUEST_CREATED',
        actor:     req.advisor.id,
        dataJson:  JSON.stringify({ kycCacheHit, transactionType }),
        ip:        req.ip,
      },
    })

    const signingUrl = `${clientPortalUrl}/#/client/${token}`

    // ── Responder inmediatamente ──────────────────────────────────────────────
    res.status(201).json({
      success: true,
      data: {
        id:           request.id,
        token:        request.token,
        status:       request.status,
        signingUrl,
        kycCacheHit,
        expiresAt:    request.expiresAt,
        templateType: request.templateType,
      },
    })

    // ── Tareas en segundo plano (fire-and-forget) ─────────────────────────────
    setImmediate(async () => {
      try {
        // OCR si hay archivo y no hay cache
        if (req.file && !kycCacheHit) {
          await runOCRBackground(request.id, req.file.path)
        }
        // Enviar email con enlace de firma
        await mailService.sendSigningLink({
          clientName,
          clientEmail:  client.email,
          signingUrl,
          vehicleModel,
          amountUsd:    parseFloat(agreedAmountUsd).toLocaleString('en-US', { minimumFractionDigits: 2 }),
          advisorName:  req.advisor.name,
        })
      } catch (bgErr) {
        logger.error('Error en tarea de fondo (OCR/Email)', { error: bgErr.message })
      }
    })

  } catch (err) {
    next(err)
  }
}

async function runOCRBackground(requestId, filePath) {
  try {
    logger.info('OCR: iniciando en segundo plano', { requestId })
    await prisma.request.update({ where: { id: requestId }, data: { ocrStatus: 'PROCESSING' } })

    const ocrData = await ocrService.extractIdData(filePath)

    await prisma.request.update({
      where: { id: requestId },
      data:  { ocrResultJson: JSON.stringify(ocrData), ocrStatus: 'DONE' },
    })
    await prisma.auditLog.create({
      data: {
        requestId,
        action:   'OCR_COMPLETE',
        actor:    'system',
        dataJson: JSON.stringify({ confidence: ocrData.confidence }),
      },
    })
    logger.info('OCR: completado', { requestId, confidence: ocrData.confidence })
  } catch (err) {
    await prisma.request.update({ where: { id: requestId }, data: { ocrStatus: 'FAILED' } }).catch(() => {})
    logger.error('OCR: fallido', { requestId, error: err.message })
  }
}

// ── GET /api/v1/requests (lista para asesor) ──────────────────────────────────

async function listRequests(req, res, next) {
  try {
    const { status, page = '1', limit = '20' } = req.query
    const skip = (parseInt(page) - 1) * parseInt(limit)

    const where = {
      advisorId: req.advisor.id,
      ...(status ? { status } : {}),
    }

    const [requests, total] = await Promise.all([
      prisma.request.findMany({
        where,
        skip,
        take:    parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: { client: true, bankAccount: true },
      }),
      prisma.request.count({ where }),
    ])

    res.json({
      data:  requests,
      meta:  { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / parseInt(limit)) },
    })
  } catch (err) {
    next(err)
  }
}

// ── GET /api/v1/requests/:token (portal cliente) ──────────────────────────────

async function getRequestByToken(req, res, next) {
  try {
    const { request } = req     // inyectado por validateToken middleware

    res.json({
      data: {
        token:           request.token,
        status:          request.status,
        clientName:      request.client.fullName,
        vehicleModel:    request.vehicleModel,
        agreedAmountUsd: request.agreedAmountUsd,
        transactionType: request.transactionType,
        kycRequired:     !request.kycCacheUsed,
        // Datos de cuenta bancaria: expuestos al cliente (sólo lectura, no editables)
        bankAccount: {
          bankName:    request.bankAccount.bankName,
          accountType: request.bankAccount.accountType,
          lastFour:    request.bankAccount.lastFour,
          beneficiary: request.bankAccount.beneficiary,
          // fullNumber NO se expone al cliente para seguridad
        },
        expiresAt: request.expiresAt,
      },
    })
  } catch (err) {
    next(err)
  }
}

// ── GET /api/v1/bank-accounts (catálogo para asesor) ─────────────────────────

async function listBankAccounts(req, res, next) {
  try {
    const accounts = await prisma.bankAccount.findMany({
      where:   { isActive: true },
      select:  { id: true, bankName: true, accountType: true, currency: true, lastFour: true, beneficiary: true },
      orderBy: { bankName: 'asc' },
    })
    res.json({ data: accounts })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  login,
  createRequest,
  createRequestValidation,
  listRequests,
  getRequestByToken,
  listBankAccounts,
}

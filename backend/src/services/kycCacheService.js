/**
 * KYC Cache Service — Optimización de tokens de identidad para abonos múltiples
 *
 * Si un cliente ya completó KYC en los últimos N días (parametrizable via KYC_CACHE_DAYS),
 * el backend omite las llamadas a OCR y Authenticsing en las solicitudes siguientes.
 *
 * Flujo:
 *   1. Al crear solicitud → checkKycCache(cedula) → si válido, skip OCR/KYC
 *   2. Al completar KYC  → storeKycCache(clientId, sessionId, ocrData)
 *   3. Al usar el cache  → el campo kycCacheUsed=true queda en el registro
 */

const prisma = require('../config/database')
const logger = require('../config/logger')
const { kycCacheDays } = require('../config/env')

/**
 * Verifica si el cliente tiene un token KYC vigente.
 * @param {string} cedula - Cédula del cliente
 * @returns {Promise<Object|null>} KycToken record o null si no existe/expiró
 */
async function checkKycCache(cedula) {
  const client = await prisma.client.findUnique({
    where:   { cedula },
    include: { kycToken: true },
  })

  if (!client?.kycToken) return null

  const now = new Date()
  if (now > new Date(client.kycToken.expiresAt)) {
    // Token expirado: lo eliminamos
    await prisma.kycToken.delete({ where: { id: client.kycToken.id } }).catch(() => {})
    logger.info('KYC cache: token expirado eliminado', { cedula })
    return null
  }

  logger.info('KYC cache: token vigente encontrado', {
    cedula,
    expiresAt: client.kycToken.expiresAt,
    daysLeft:  Math.ceil((new Date(client.kycToken.expiresAt) - now) / 86_400_000),
  })

  return {
    ...client.kycToken,
    ocrData: JSON.parse(client.kycToken.ocrDataJson),
  }
}

/**
 * Almacena o actualiza el token de KYC para un cliente.
 * Renueva la expiración si ya existía.
 *
 * @param {string} clientId   - ID del cliente en BD
 * @param {string} sessionId  - ID de sesión biométrica de Authenticsing
 * @param {Object} ocrData    - Datos extraídos por OCR
 */
async function storeKycCache(clientId, sessionId, ocrData) {
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + kycCacheDays)

  await prisma.kycToken.upsert({
    where:  { clientId },
    update: {
      sessionId,
      ocrDataJson: JSON.stringify(ocrData),
      expiresAt,
    },
    create: {
      clientId,
      sessionId,
      ocrDataJson: JSON.stringify(ocrData),
      expiresAt,
    },
  })

  logger.info('KYC cache: token almacenado', {
    clientId,
    expiresAt,
    cacheDays: kycCacheDays,
  })
}

/**
 * Invalida el token KYC de un cliente (p.ej., si la cédula cambió o venció).
 */
async function invalidateKycCache(cedula) {
  const client = await prisma.client.findUnique({
    where: { cedula },
    select: { id: true },
  })
  if (!client) return

  await prisma.kycToken.deleteMany({ where: { clientId: client.id } })
  logger.info('KYC cache: invalidado', { cedula })
}

module.exports = { checkKycCache, storeKycCache, invalidateKycCache }

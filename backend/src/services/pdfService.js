/**
 * PDF Service — Generación de documentos legales con PDFKit
 *
 * Genera dos plantillas dinámicas:
 *  - FICHA_ABONO_V1   → Caso A (Titular declara pago)
 *  - CARTA_TERCERO_V1 → Caso B (Tercero declara y autoriza)
 */

const PDFDocument = require('pdfkit')
const logger      = require('../config/logger')

const COMPANY     = 'MOTORES LA VICTORIA, C.A.'
const COMPANY_RIF = 'J-29.876.543-2'
const VERIFY_URL  = 'https://validar.motoreslavictoria.com'

// ── Helpers de diseño ──────────────────────────────────────────────────────────

function drawHeader(doc, title) {
  // Franja oscura superior
  doc.rect(0, 0, doc.page.width, 80).fill('#1E293B')

  doc.fillColor('#FFFFFF')
     .fontSize(16)
     .font('Helvetica-Bold')
     .text(COMPANY, 50, 20, { align: 'center' })
     .fontSize(8)
     .font('Helvetica')
     .text(`RIF: ${COMPANY_RIF}  ·  Sistema de Firma Electrónica`, 50, 44, { align: 'center' })

  doc.fillColor('#DC2626')
     .rect(50, 72, doc.page.width - 100, 3)
     .fill()

  doc.fillColor('#1E293B')
     .fontSize(13)
     .font('Helvetica-Bold')
     .text(title, 50, 92, { align: 'center' })

  doc.moveTo(50, 115).lineTo(doc.page.width - 50, 115).strokeColor('#E2E8F0').stroke()
  doc.moveDown(0.5)
}

function sectionTitle(doc, label) {
  doc.fillColor('#334155')
     .fontSize(8)
     .font('Helvetica-Bold')
     .text(label.toUpperCase(), { characterSpacing: 1.2 })
     .moveDown(0.3)
  doc.moveTo(doc.x, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor('#E2E8F0').stroke()
  doc.moveDown(0.4)
}

function field(doc, label, value) {
  doc.fillColor('#64748B').fontSize(8).font('Helvetica').text(`${label}:  `, { continued: true })
  doc.fillColor('#0F172A').fontSize(9).font('Helvetica-Bold').text(value ?? '—')
  doc.moveDown(0.25)
}

function paragraph(doc, text) {
  doc.fillColor('#1E293B').fontSize(9.5).font('Helvetica')
     .text(text, { lineGap: 3, align: 'justify' })
     .moveDown(0.6)
}

function drawFooter(doc, token, cryptoStamp) {
  const bottom = doc.page.height - 70
  doc.moveTo(50, bottom).lineTo(doc.page.width - 50, bottom).strokeColor('#E2E8F0').stroke()

  doc.fillColor('#94A3B8').fontSize(7).font('Helvetica')
     .text(`Documento generado electrónicamente con validez legal.`, 50, bottom + 8, { align: 'center' })
     .text(`Verificar autenticidad en: ${VERIFY_URL}/${token}`, 50, bottom + 18, { align: 'center' })
     .text(`Estampa Criptográfica: ${cryptoStamp ?? 'PENDIENTE'}`, 50, bottom + 28, { align: 'center' })
     .text(`Generado: ${new Date().toLocaleString('es-VE', { timeZone: 'America/Caracas' })}`, 50, bottom + 38, { align: 'center' })
}

// ── Firmante ───────────────────────────────────────────────────────────────────

function drawSignatureArea(doc, signerName, signatureBase64) {
  doc.moveDown(0.8)
  sectionTitle(doc, 'Firma del Declarante')

  if (signatureBase64) {
    try {
      const imgBuffer = Buffer.from(
        signatureBase64.replace(/^data:image\/\w+;base64,/, ''),
        'base64'
      )
      doc.image(imgBuffer, doc.x, doc.y, { width: 200, height: 80, fit: [200, 80] })
      doc.moveDown(5.5)
    } catch {
      doc.moveDown(3)
    }
  } else {
    doc.moveDown(3)
  }

  const lineY = doc.y
  doc.moveTo(50, lineY).lineTo(250, lineY).strokeColor('#1E293B').lineWidth(0.5).stroke()
  doc.fillColor('#334155').fontSize(8).font('Helvetica')
     .text(signerName, 50, lineY + 4)
     .text(`Fecha: ${new Date().toLocaleDateString('es-VE')}  ·  Lugar: Venezuela`, 50, lineY + 14)
}

// ── Función principal bufferizado ──────────────────────────────────────────────

function buildPdf(drawFn) {
  return new Promise((resolve, reject) => {
    const doc    = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true })
    const chunks = []

    doc.on('data',  (c)   => chunks.push(c))
    doc.on('end',   ()    => resolve(Buffer.concat(chunks)))
    doc.on('error', (err) => reject(err))

    try {
      drawFn(doc)
      doc.end()
    } catch (err) {
      reject(err)
    }
  })
}

// ══════════════════════════════════════════════════════════════════════════════
// Plantilla A — Ficha de Confirmación de Abono (Titular)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * @param {Object} data
 * @param {string} data.token
 * @param {string} data.clientName
 * @param {string} data.cedula
 * @param {string} data.residencyType
 * @param {string} data.vehicleModel
 * @param {string} data.vehicleDetails
 * @param {number} data.agreedAmountUsd
 * @param {string} data.bankName
 * @param {string} data.accountType
 * @param {string} data.accountNumber
 * @param {string} data.bankOrigin
 * @param {string} data.referenceNumber
 * @param {string} data.transactionDate
 * @param {number} data.declaredAmount
 * @param {string} [data.signatureBase64]
 * @param {string} [data.cryptoStamp]
 */
async function generateFichaAbono(data) {
  logger.info('PDF: generando Ficha de Abono', { token: data.token })

  return buildPdf((doc) => {
    drawHeader(doc, 'FICHA DE CONFIRMACIÓN DE ABONO')

    // Control number
    doc.fillColor('#DC2626').fontSize(8).font('Helvetica-Bold')
       .text(`N° DE CONTROL: ${data.token}`, { align: 'right' }).moveDown(0.8)

    // ── Datos del declarante ────────────────────────────────────────────────
    sectionTitle(doc, 'Datos del Declarante')
    field(doc, 'Nombre completo',  data.clientName)
    field(doc, 'Cédula de Identidad', data.cedula)
    field(doc, 'Condición de Residencia', data.residencyType?.replace('_', ' '))
    doc.moveDown(0.4)

    // ── Datos del vehículo ──────────────────────────────────────────────────
    sectionTitle(doc, 'Datos del Vehículo')
    field(doc, 'Modelo', data.vehicleModel)
    if (data.vehicleDetails) field(doc, 'Descripción', data.vehicleDetails)
    field(doc, 'Monto Pactado', `USD ${Number(data.agreedAmountUsd).toLocaleString('en-US', { minimumFractionDigits: 2 })}`)
    doc.moveDown(0.4)

    // ── Cuenta destino (bloqueada, pre-asignada por asesor) ─────────────────
    sectionTitle(doc, 'Cuenta Destino Asignada')
    field(doc, 'Banco Destino',  data.bankName)
    field(doc, 'Tipo de Cuenta', data.accountType)
    field(doc, 'N° de Cuenta',   data.accountNumber)
    field(doc, 'Beneficiario',   COMPANY)
    doc.moveDown(0.4)

    // ── Datos de la transferencia declarada ─────────────────────────────────
    sectionTitle(doc, 'Datos de la Transferencia Declarada')
    field(doc, 'Banco de Origen',     data.bankOrigin)
    field(doc, 'N° de Referencia',    data.referenceNumber)
    field(doc, 'Fecha de la Transacción', data.transactionDate)
    field(doc, 'Monto Declarado (USD)',
      `USD ${Number(data.declaredAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`)
    doc.moveDown(0.6)

    // ── Declaración jurada ──────────────────────────────────────────────────
    sectionTitle(doc, 'Declaración')
    paragraph(doc,
      `Yo, ${data.clientName}, titular de la Cédula de Identidad N° ${data.cedula}, ` +
      `en mi carácter de comprador y declarante, manifiesto bajo fe de juramento que he efectuado ` +
      `una transferencia bancaria por la cantidad de ` +
      `USD ${Number(data.declaredAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}, ` +
      `en fecha ${data.transactionDate}, a través de ${data.bankOrigin}, ` +
      `bajo el número de referencia ${data.referenceNumber}, destinada a la cuenta N° ${data.accountNumber} ` +
      `a nombre de ${COMPANY}, en ${data.bankName}, correspondiente al abono inicial ` +
      `por la adquisición del vehículo ${data.vehicleModel}.`
    )
    paragraph(doc,
      `Declaro que los fondos utilizados son de mi legítima propiedad y origen lícito, ` +
      `en cumplimiento con la Ley Orgánica contra la Delincuencia Organizada y ` +
      `Financiamiento al Terrorismo (LOCDOFT) vigente en la República Bolivariana de Venezuela.`
    )
    paragraph(doc,
      `Autorizo a ${COMPANY} a verificar la información declarada mediante los canales ` +
      `bancarios correspondientes y entiendo que cualquier discrepancia anulará el proceso de adquisición.`
    )

    drawSignatureArea(doc, data.clientName, data.signatureBase64)
    drawFooter(doc, data.token, data.cryptoStamp)
  })
}

// ══════════════════════════════════════════════════════════════════════════════
// Plantilla B — Carta de Tercero / Justificación de Pago por Tercero
// ══════════════════════════════════════════════════════════════════════════════

/**
 * @param {Object} data — mismos campos que generateFichaAbono
 *   + data.thirdPartyName, data.thirdPartyCedula
 */
async function generateCartaTercero(data) {
  logger.info('PDF: generando Carta de Tercero', { token: data.token })

  return buildPdf((doc) => {
    drawHeader(doc, 'CARTA DE AUTORIZACIÓN Y JUSTIFICACIÓN DE PAGO POR TERCERO')

    doc.fillColor('#DC2626').fontSize(8).font('Helvetica-Bold')
       .text(`N° DE CONTROL: ${data.token}`, { align: 'right' }).moveDown(0.8)

    // ── Datos del comprador ─────────────────────────────────────────────────
    sectionTitle(doc, 'Datos del Comprador (Titular del Vehículo)')
    field(doc, 'Nombre completo',     data.clientName)
    field(doc, 'Cédula de Identidad', data.cedula)
    field(doc, 'Condición',           data.residencyType?.replace('_', ' '))
    doc.moveDown(0.4)

    // ── Datos del tercero pagador ───────────────────────────────────────────
    sectionTitle(doc, 'Datos del Tercero Pagador (Declarante)')
    field(doc, 'Nombre completo',     data.thirdPartyName   ?? data.clientName)
    field(doc, 'Cédula de Identidad', data.thirdPartyCedula ?? data.cedula)
    doc.moveDown(0.4)

    // ── Vehículo ────────────────────────────────────────────────────────────
    sectionTitle(doc, 'Vehículo Objeto de la Transacción')
    field(doc, 'Modelo', data.vehicleModel)
    if (data.vehicleDetails) field(doc, 'Descripción', data.vehicleDetails)
    field(doc, 'Monto Pactado', `USD ${Number(data.agreedAmountUsd).toLocaleString('en-US', { minimumFractionDigits: 2 })}`)
    doc.moveDown(0.4)

    // ── Cuenta destino ──────────────────────────────────────────────────────
    sectionTitle(doc, 'Cuenta Destino Asignada')
    field(doc, 'Banco Destino',  data.bankName)
    field(doc, 'Tipo de Cuenta', data.accountType)
    field(doc, 'N° de Cuenta',   data.accountNumber)
    field(doc, 'Beneficiario',   COMPANY)
    doc.moveDown(0.4)

    // ── Declaración de transferencia ────────────────────────────────────────
    sectionTitle(doc, 'Datos de la Transferencia Declarada')
    field(doc, 'Banco de Origen',        data.bankOrigin)
    field(doc, 'N° de Referencia',       data.referenceNumber)
    field(doc, 'Fecha de Transacción',   data.transactionDate)
    field(doc, 'Monto Declarado (USD)',
      `USD ${Number(data.declaredAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`)
    doc.moveDown(0.6)

    // ── Carta / Declaración ─────────────────────────────────────────────────
    sectionTitle(doc, 'Justificación y Autorización')
    paragraph(doc,
      `Yo, ${data.thirdPartyName ?? data.clientName}, titular de la Cédula de Identidad ` +
      `N° ${data.thirdPartyCedula ?? data.cedula}, declaro bajo fe de juramento que, actuando ` +
      `en nombre y con la plena autorización del ciudadano(a) ${data.clientName}, ` +
      `titular de la C.I. N° ${data.cedula}, he efectuado una transferencia bancaria por la cantidad de ` +
      `USD ${Number(data.declaredAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}, ` +
      `en fecha ${data.transactionDate}, a través de ${data.bankOrigin}, ` +
      `bajo el número de referencia ${data.referenceNumber}, destinada a la cuenta ` +
      `N° ${data.accountNumber} a nombre de ${COMPANY} en ${data.bankName}.`
    )
    paragraph(doc,
      `Dicho pago corresponde al abono inicial por la adquisición del vehículo ${data.vehicleModel}, ` +
      `cuya titularidad recae en el ciudadano(a) arriba mencionado.`
    )
    paragraph(doc,
      `Declaro que los fondos transferidos son de origen lícito y mi legítima propiedad. ` +
      `Autorizo expresamente a ${COMPANY} a verificar la transacción y libero a la empresa ` +
      `de toda responsabilidad derivada de controversias sobre la titularidad de los fondos.`
    )

    drawSignatureArea(doc, data.thirdPartyName ?? data.clientName, data.signatureBase64)
    drawFooter(doc, data.token, data.cryptoStamp)
  })
}

module.exports = { generateFichaAbono, generateCartaTercero }

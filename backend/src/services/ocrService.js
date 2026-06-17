/**
 * OCR Service — Extracción de datos de cédulas venezolanas via OpenRouter
 *
 * Modelos gratuitos con fallback automático:
 *   1. google/gemma-4-26b-a4b-it:free  (26B params, mejor instrucción)
 *   2. nvidia/nemotron-nano-12b-v2-vl:free (diseñado para visión)
 *
 * Compatible con la especificación OpenAI (igual al ejemplo Python con openai SDK).
 */

const axios  = require('axios')
const fs     = require('fs')
const path   = require('path')
const logger = require('../config/logger')
const { openrouter } = require('../config/env')

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'

// Modelos en orden de preferencia — el primero que responda correctamente gana
const FREE_VISION_MODELS = [
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-nano-12b-v2-vl:free',
]

const EXTRACTION_PROMPT = `Eres un experto en lectura de cédulas de identidad venezolanas (Cédula de Identidad Laminada).

ESTRUCTURA DE LA CÉDULA VENEZOLANA — busca EXACTAMENTE estas etiquetas:
- "APELLIDOS" → apellidos del titular (ej: ORTEGA MILIAN)
- "NOMBRES"   → nombres del titular (ej: CESAR AUGUSTO)
- Número con prefijo V o E → número de cédula (ej: V 31.065.210)
- "F.NACIMIENTO" → fecha de nacimiento
- "EDO.CIVIL"    → estado civil
- "F.EXPEDICION" → fecha de expedición del documento
- "F.VENCIMIENTO"→ fecha de vencimiento del documento
- "VENEZOLANO" / "EXTRANJERO" = NACIONALIDAD, NUNCA es el nombre

REGLAS OBLIGATORIAS:
1. fullName = NOMBRES + espacio + APELLIDOS  →  "CESAR AUGUSTO ORTEGA MILIAN"
2. NUNCA pongas "VENEZOLANO" o "EXTRANJERO" en fullName
3. Cédula con prefijo y puntos →  "V-31.065.210"
4. Fechas en formato DD/MM/YYYY tal como aparecen. Vencimiento puede ser MM/YYYY
5. Devuelve ÚNICAMENTE el objeto JSON, sin texto adicional ni bloques markdown

{
  "fullName":       "NOMBRES APELLIDOS completos",
  "cedula":         "V-XX.XXX.XXX",
  "birthDate":      "DD/MM/YYYY",
  "expeditionDate": "DD/MM/YYYY",
  "expiryDate":     "MM/YYYY",
  "civilStatus":    "SOLTERO | CASADO | DIVORCIADO | VIUDO",
  "gender":         "M | F",
  "nationality":    "VENEZOLANO | EXTRANJERO",
  "documentType":   "CEDULA",
  "confidence":     0.0
}`

/**
 * Llama a un modelo de OpenRouter y devuelve el JSON parseado.
 * Lanza error si la respuesta no es un JSON válido.
 */
async function callModel(model, base64, mimeType) {
  const payload = {
    model,
    messages: [
      {
        role: 'user',
        content: [
          {
            type:      'image_url',
            image_url: { url: `data:${mimeType};base64,${base64}` },
          },
          {
            type: 'text',
            text: EXTRACTION_PROMPT,
          },
        ],
      },
    ],
    max_tokens:  600,
    temperature: 0,
  }

  const response = await axios.post(OPENROUTER_URL, payload, {
    headers: {
      'Authorization': `Bearer ${openrouter.apiKey}`,
      'Content-Type':  'application/json',
      'HTTP-Referer':  'https://motoreslavictoria.com',
      'X-Title':       'Motores La Victoria - OCR',
    },
    timeout: 40_000,
  })

  const raw = response.data.choices?.[0]?.message?.content?.trim()
  if (!raw) throw new Error('Respuesta vacía del modelo.')

  // Extraer el objeto JSON aunque venga envuelto en bloques markdown
  const match = raw.match(/\{[\s\S]*\}/)
  if (!match) throw new Error('No se encontró JSON en la respuesta.')

  return JSON.parse(match[0])
}

/**
 * Extrae datos de un documento de identidad desde una ruta de archivo local.
 * Intenta cada modelo en orden; usa el primero que responda con JSON válido.
 *
 * @param {string} filePath - Ruta absoluta al archivo de imagen/PDF
 * @returns {Promise<Object>} Datos extraídos
 */
async function extractIdData(filePath) {
  const ext      = path.extname(filePath).toLowerCase()
  const mimeType = ext === '.pdf'
    ? 'application/pdf'
    : `image/${ext.slice(1).replace('jpg', 'jpeg')}`

  const base64 = fs.readFileSync(filePath).toString('base64')

  // Determinar qué modelos usar: env var → lista free
  const primaryModel = openrouter.model &&
    !openrouter.model.includes('claude-3.5-sonnet') &&
    !openrouter.model.includes('claude-haiku-4-5')
    ? openrouter.model
    : null

  const modelsToTry = primaryModel
    ? [primaryModel, ...FREE_VISION_MODELS.filter(m => m !== primaryModel)]
    : FREE_VISION_MODELS

  let lastError
  for (const model of modelsToTry) {
    try {
      logger.debug('OCR: intentando modelo', { model, file: path.basename(filePath) })
      const parsed = await callModel(model, base64, mimeType)

      logger.info('OCR completado', {
        model,
        cedula:     parsed.cedula,
        fullName:   parsed.fullName,
        confidence: parsed.confidence,
      })
      return { ...parsed, _model: model }
    } catch (err) {
      logger.warn(`OCR: modelo falló — ${model}`, { error: err.message })
      lastError = err
    }
  }

  throw new Error(`OCR: todos los modelos fallaron. Último error: ${lastError?.message}`)
}

function mockExtractIdData(filePath) {
  logger.warn('OCR MOCK activo', { file: path.basename(filePath) })
  return Promise.resolve({
    fullName:       'Carlos Mendoza',
    cedula:         'V-12.345.678',
    birthDate:      '15/03/1985',
    expeditionDate: '10/01/2020',
    expiryDate:     '01/2030',
    civilStatus:    'SOLTERO',
    gender:         'M',
    nationality:    'VENEZOLANO',
    documentType:   'CEDULA',
    confidence:     0.0,
    _mock:          true,
  })
}

module.exports = {
  extractIdData: process.env.NODE_ENV === 'test' ? mockExtractIdData : extractIdData,
}

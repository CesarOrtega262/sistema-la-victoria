const express    = require('express')
const cors       = require('cors')
const helmet     = require('helmet')
const rateLimit  = require('express-rate-limit')
const path       = require('path')

const routes        = require('./routes/api')
const errorHandler  = require('./middleware/errorHandler')
const { nodeEnv, clientPortalUrl } = require('./config/env')

const app = express()

// ── Seguridad ──────────────────────────────────────────────────────────────────
app.use(helmet())
app.use(cors({
  origin: nodeEnv === 'production'
    ? [clientPortalUrl, 'https://backoffice.motoreslavictoria.com']
    : true,
  credentials: true,
}))

// ── Rate limiting ──────────────────────────────────────────────────────────────
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 min
  max:      100,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { error: 'Demasiadas solicitudes. Intenta en 15 minutos.' },
}))

// Límite más estricto para firma (previene abuso)
app.use('/api/v1/requests/:token/sign', rateLimit({
  windowMs: 60 * 60 * 1000,  // 1 hora
  max:      5,
  message: { error: 'Límite de intentos de firma alcanzado.' },
}))

// ── Parsers ────────────────────────────────────────────────────────────────────
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true }))

// ── Archivos estáticos (PDFs firmados descargables) ───────────────────────────
app.use('/files', express.static(path.resolve('./uploads')))

// ── Rutas ──────────────────────────────────────────────────────────────────────
app.use('/api/v1', routes)

// ── Health check ───────────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', env: nodeEnv }))

// ── Raíz — info de la API ──────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    sistema:  'Motores La Victoria C.A. — API de Firma y Abonos',
    version:  'v1.0.0',
    estado:   'operativo',
    entorno:  nodeEnv,
    endpoints: {
      health:       'GET  /health',
      login:        'POST /api/v1/auth/login',
      cuentas:      'GET  /api/v1/bank-accounts',
      solicitudes:  'POST /api/v1/requests',
      portal:       'GET  /api/v1/requests/:token',
      biometria:    'POST /api/v1/requests/:token/biometrics',
      pago:         'POST /api/v1/requests/:token/payment',
      firma:        'POST /api/v1/requests/:token/sign',
      conciliacion: 'POST /api/v1/requests/:id/reconcile',
    },
    docs: 'Ver swagger.yaml en el directorio raíz del backend',
  })
})

// ── 404 ────────────────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }))

// ── Error handler ──────────────────────────────────────────────────────────────
app.use(errorHandler)

module.exports = app

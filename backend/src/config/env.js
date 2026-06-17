require('dotenv').config()

const required = [
  'DATABASE_URL',
  'JWT_SECRET',
  'OPENROUTER_API_KEY',
]

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Variable de entorno requerida no definida: ${key}`)
  }
}

module.exports = {
  port:               parseInt(process.env.PORT || '3001', 10),
  nodeEnv:            process.env.NODE_ENV || 'development',
  baseUrl:            process.env.BASE_URL || 'http://localhost:3001',
  clientPortalUrl:    process.env.CLIENT_PORTAL_URL || 'http://localhost:5173',

  jwt: {
    secret:    process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },

  openrouter: {
    apiKey: process.env.OPENROUTER_API_KEY,
    model:  process.env.OPENROUTER_MODEL || 'anthropic/claude-3.5-sonnet',
  },

  authenticsing: {
    baseUrl:  process.env.AUTHENTICSING_BASE_URL || 'https://api.authenticsing.com/v2',
    apiKey:   process.env.AUTHENTICSING_API_KEY  || '',
    simulate: process.env.AUTHENTICSING_SIMULATE !== 'false',
  },

  mail: {
    host:    process.env.MAIL_HOST   || 'smtp.gmail.com',
    port:    parseInt(process.env.MAIL_PORT || '587', 10),
    secure:  process.env.MAIL_SECURE === 'true',
    user:    process.env.MAIL_USER   || '',
    pass:    process.env.MAIL_PASS   || '',
    from:    process.env.MAIL_FROM   || 'Motores La Victoria <noreply@motoreslavictoria.com>',
  },

  upload: {
    maxMb: parseInt(process.env.UPLOAD_MAX_MB || '10', 10),
    dir:   process.env.UPLOAD_DIR || './uploads',
  },

  kycCacheDays:        parseInt(process.env.KYC_CACHE_DAYS     || '45', 10),
  requestTokenHours:   parseInt(process.env.REQUEST_TOKEN_HOURS || '72', 10),
}

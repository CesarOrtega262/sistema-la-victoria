const { createLogger, format, transports } = require('winston')
const { nodeEnv } = require('./env')

const logger = createLogger({
  level: nodeEnv === 'production' ? 'info' : 'debug',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.errors({ stack: true }),
    nodeEnv === 'production'
      ? format.json()
      : format.printf(({ timestamp, level, message, ...meta }) => {
          const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : ''
          return `${timestamp} [${level.toUpperCase()}] ${message}${extra}`
        })
  ),
  transports: [
    new transports.Console(),
    ...(nodeEnv === 'production'
      ? [new transports.File({ filename: 'logs/error.log', level: 'error' }),
         new transports.File({ filename: 'logs/combined.log' })]
      : []),
  ],
})

module.exports = logger

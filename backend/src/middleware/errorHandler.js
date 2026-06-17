const logger = require('../config/logger')

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  const status  = err.statusCode || err.status || 500
  const message = err.message || 'Error interno del servidor'

  if (status >= 500) {
    logger.error(message, { stack: err.stack, path: req.path, method: req.method })
  }

  res.status(status).json({
    error:   message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  })
}

module.exports = errorHandler

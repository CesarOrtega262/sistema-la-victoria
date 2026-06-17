const prisma = require('../config/database')

// Carga la solicitud desde el token público y la adjunta a req.request
async function validateRequestToken(req, res, next) {
  const { token } = req.params
  if (!token) return res.status(400).json({ error: 'Token requerido.' })

  const request = await prisma.request.findUnique({
    where: { token },
    include: {
      client:      true,
      bankAccount: true,
      advisor:     true,
      payment:     true,
    },
  })

  if (!request) return res.status(404).json({ error: 'Solicitud no encontrada.' })
  if (new Date() > new Date(request.expiresAt)) {
    return res.status(410).json({ error: 'El enlace ha expirado. Contacta al asesor.' })
  }

  req.request = request
  next()
}

module.exports = { validateRequestToken }

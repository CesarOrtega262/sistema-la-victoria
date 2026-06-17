const jwt    = require('jsonwebtoken')
const prisma = require('../config/database')
const { jwt: jwtCfg } = require('../config/env')

// Valida JWT del asesor (endpoints de back-office)
async function requireAdvisor(req, res, next) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autorización requerido.' })
  }

  try {
    const payload = jwt.verify(header.slice(7), jwtCfg.secret)
    const advisor = await prisma.advisor.findUnique({ where: { id: payload.sub } })

    if (!advisor || !advisor.isActive) {
      return res.status(401).json({ error: 'Asesor no autorizado.' })
    }

    req.advisor = advisor
    next()
  } catch {
    res.status(401).json({ error: 'Token inválido o expirado.' })
  }
}

module.exports = { requireAdvisor }

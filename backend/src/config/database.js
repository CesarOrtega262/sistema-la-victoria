const { PrismaClient } = require('@prisma/client')
const { nodeEnv } = require('./env')

const prisma = new PrismaClient({
  log: nodeEnv === 'development' ? ['query', 'warn', 'error'] : ['error'],
})

module.exports = prisma

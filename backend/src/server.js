require('./config/env')          // valida variables antes de cualquier otra cosa
const app    = require('./app')
const prisma = require('./config/database')
const logger = require('./config/logger')
const { port } = require('./config/env')

async function start() {
  await prisma.$connect()
  logger.info('Base de datos conectada.')

  const server = app.listen(port, () => {
    logger.info(`API Motores La Victoria corriendo en http://localhost:${port}`)
    logger.info(`Docs: http://localhost:${port}/api/v1/docs`)
  })

  const shutdown = async (signal) => {
    logger.info(`${signal} recibido — cerrando servidor.`)
    server.close(async () => {
      await prisma.$disconnect()
      process.exit(0)
    })
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT',  () => shutdown('SIGINT'))
}

start().catch((err) => {
  console.error('Error al iniciar el servidor:', err)
  process.exit(1)
})

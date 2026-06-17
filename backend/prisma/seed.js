const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function main() {
  // ── Asesor por defecto ────────────────────────────────────────────────────
  await prisma.advisor.upsert({
    where: { email: 'juan.ramirez@motoreslavictoria.com' },
    update: {},
    create: {
      name:     'Lic. Juan Ramírez Torres',
      email:    'juan.ramirez@motoreslavictoria.com',
      password: await bcrypt.hash('Motores2026!', 12),
    },
  })

  // ── Catálogo de Cuentas Bancarias ─────────────────────────────────────────
  const accounts = [
    {
      bankName:    'Banesco Panamá',
      accountType: 'Ahorros USD',
      currency:    'USD',
      lastFour:    '9876',
      fullNumber:  '0102-0345-5000-9876',
      beneficiary: 'Motores La Victoria, C.A.',
      swift:       'BAPAPAPA',
    },
    {
      bankName:    'Mercantil Panamá',
      accountType: 'Corriente USD',
      currency:    'USD',
      lastFour:    '1234',
      fullNumber:  '0105-0044-0000-1234',
      beneficiary: 'Motores La Victoria, C.A.',
      swift:       'MRCLPAPA',
    },
    {
      bankName:    'Zelle',
      accountType: 'Transferencia USD',
      currency:    'USD',
      lastFour:    'ZLLE',
      fullNumber:  'pagos@motoreslavictoria.com',
      beneficiary: 'Motores La Victoria, C.A.',
    },
    {
      bankName:    'Bank of America',
      accountType: 'Checking USD',
      currency:    'USD',
      lastFour:    '3301',
      fullNumber:  '898000003301',
      beneficiary: 'Motores La Victoria CA',
      swift:       'BOFAUS3N',
    },
  ]

  for (const acc of accounts) {
    await prisma.bankAccount.upsert({
      where: { id: `seed-${acc.bankName.toLowerCase().replace(/\s/g, '-')}` },
      update: {},
      create: { id: `seed-${acc.bankName.toLowerCase().replace(/\s/g, '-')}`, ...acc },
    })
  }

  console.log('✓ Seed completado — asesor y cuentas bancarias creados.')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())

import { ConfigError } from '../src/server/config/error'
import { mongoClient } from '../src/server/db/client'
import { seedProducts } from '../src/server/db/seed-products'
import { log, reason } from '../src/server/logger'

async function main() {
  const client = mongoClient()
  try {
    await client.connect()
    log('info', 'products.seeded', await seedProducts(client.db()))
  } finally {
    await client.close()
  }
}

try {
  await main()
} catch (error) {
  log('error', 'products.seed_failed', {
    reason: error instanceof ConfigError ? 'CONFIG' : reason(error),
    detail: error instanceof ConfigError ? error.message : undefined,
  })
  process.exitCode = 1
}

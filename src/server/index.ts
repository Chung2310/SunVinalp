import { ConfigError } from './config/error'
import { log, reason } from './logger'

try {
  await import('./app')
} catch (error) {
  const detail = error instanceof ConfigError ? error.message : undefined
  log('error', 'server.start_failed', { reason: detail ? 'CONFIG' : reason(error), detail })
  // Startup can fail after the driver has opened sockets.
  process.exit(1)
}

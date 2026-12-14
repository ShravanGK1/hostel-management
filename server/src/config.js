import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import pino from 'pino'
import { defaultBrand } from '../../client/src/catalog.js'

dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
  quiet: true,
})
export const env = process.env
export const production = env.NODE_ENV === 'production'
export const clientUrl = env.CLIENT_URL || 'http://localhost:5173'
export const brand = env.BRAND_NAME || defaultBrand
export const logger = pino({
  level: env.LOG_LEVEL || 'info',
  redact: [
    'req.headers.authorization',
    'req.headers.cookie',
    'password',
    'token',
    'secret',
  ],
})
export function verifyConfig() {
  if (!env.MONGODB_URI) throw Error('MONGODB_URI is required.')
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'])
    if ((env[key] || '').length < 32)
      throw Error(key + ' must contain at least 32 characters.')
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET)
    throw Error('Use separate JWT secrets.')
  if (production && env.MOCK_PAYMENTS === 'true')
    throw Error('Mock payments are restricted to development.')
}

import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import mongoose from 'mongoose'
import { brand, clientUrl, env, logger, production } from './config.js'
import { authRouter, optionalAuth } from './auth.js'
import { inventoryRouter, publicProperties } from './inventory.js'
import { bookingRouter } from './bookings.js'
import { paymentRouter, webhook } from './payments.js'
import { residentRouter } from './residents.js'
import { adminRouter, contents } from './admin.js'
import { clean, ensure, errorHandler, send } from './http.js'
import { Property } from './models.js'
import { renderPage } from './public-html.js'
import { connectDatabase } from './database.js'
const prefix = '/api/v1'
export const publicPaths = [
  '/',
  '/properties',
  '/co-living',
  '/student-hostels',
  '/professional-hostels',
  '/short-term',
  '/long-term',
  '/private-rooms',
  '/shared-rooms',
  '/amenities',
  '/gallery',
  '/about',
  '/contact',
  '/faq',
  '/schedule-visit',
  '/privacy',
  '/terms',
]
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  )
const site = (env.PUBLIC_SITE_URL || clientUrl).replace(/\/$/, '')
const dist = fileURLToPath(new URL('../../client/dist', import.meta.url))
const index = fileURLToPath(
  new URL('../../client/dist/index.html', import.meta.url),
)
const originList = new Set([
  ...clientUrl.split(',').map((value) => new URL(value.trim()).origin),
  new URL(site).origin,
])
if (!production) {
  originList.add('http://localhost:5173')
  originList.add('http://127.0.0.1:5173')
}

export function createApp({
  serveClient = production,
  initializeDatabase = false,
} = {}) {
  const app = express()
  app.disable('x-powered-by')
  if (Number(env.TRUST_PROXY) > 0)
    app.set('trust proxy', Number(env.TRUST_PROXY))
  app.use((req, res, next) => {
    req.id = randomUUID()
    res.set('X-Request-Id', req.id)
    const start = Date.now()
    res.on('finish', () => {
      if (env.NODE_ENV !== 'test')
        logger.info(
          {
            id: req.id,
            method: req.method,
            status: res.statusCode,
            elapsedMs: Date.now() - start,
            route: req.route?.path,
          },
          'HTTP request',
        )
    })
    next()
  })
  app.use(
    helmet({
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      strictTransportSecurity: production ? undefined : false,
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: production ? [] : null,
          scriptSrc: [
            "'self'",
            'https://checkout.razorpay.com',
            'https://cdn.razorpay.com',
          ],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
            'https://checkout.razorpay.com',
          ],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: [
            "'self'",
            'data:',
            'https://res.cloudinary.com',
            'https://tile.openstreetmap.org',
            'https://*.razorpay.com',
          ],
          connectSrc: [
            "'self'",
            'https://*.razorpay.com',
            'https://tile.openstreetmap.org',
          ],
          frameSrc: [
            'https://api.razorpay.com',
            'https://checkout.razorpay.com',
            'https://*.razorpay.com',
          ],
        },
      },
    }),
  )
  app.get(['/health', '/health/live'], (req, res) =>
    send(res, { status: 'ok' }),
  )

  if (initializeDatabase) {
  app.use(async (req, res, next) => {
    try {
      await connectDatabase()
      next()
    } catch (error) {
      logger.error(
        { name: error.name },
        'Database initialization failed',
      )

      return res.status(503).json({
        error: {
          message: 'Database connection unavailable.',
          requestId: req.id,
        },
      })
    }
  })
}
  app.get(['/health/ready', prefix + '/health'], (req, res) => {
    const ready = mongoose.connection.readyState === 1
    send(
      res,
      { status: ready ? 'ready' : 'database_unavailable' },
      ready ? 200 : 503,
    )
  })
  const limit = (max, windowMs) =>
    rateLimit({
      limit: max,
      windowMs,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (req, res) =>
        res.status(429).json({
          error: {
            message: 'Too many requests. Please try again shortly.',
            requestId: req.id,
          },
        }),
    })
  if (env.NODE_ENV !== 'test') app.use(prefix, limit(300, 15 * 60 * 1000))
  app.use(
    prefix,
    cors({
      origin: (origin, callback) =>
        callback(null, !origin || originList.has(origin)),
      credentials: true,
    }),
  )
  app.post(prefix + '/payments/webhook', ...webhook)
  app.use(
    prefix,
    (req, res, next) => {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        const origin = req.get('Origin')
        const fetchSite = req.get('Sec-Fetch-Site')
        ensure(
          origin
            ? originList.has(origin)
            : !['cross-site', 'same-site'].includes(fetchSite),
          403,
          'This request origin is not allowed.',
        )
      }
      next()
    },
    express.json({ limit: '256kb' }),
    cookieParser(),
    (req, res, next) => {
      clean(req.query)
      if (req.body) req.body = clean(req.body)
      res.set('Cache-Control', 'no-store')
      next()
    },
    optionalAuth,
  )
  if (env.NODE_ENV !== 'test') {
    app.use(
      [
        prefix + '/auth/login',
        prefix + '/auth/register',
        prefix + '/auth/forgot-password',
        prefix + '/auth/reset-password',
      ],
      limit(12, 15 * 60 * 1000),
    )
    app.post(
      [prefix + '/visits', prefix + '/enquiries'],
      limit(15, 15 * 60 * 1000),
    )
  }
  app.use(prefix + '/auth', authRouter)
  app.use(
    prefix,
    inventoryRouter,
    bookingRouter,
    paymentRouter,
    residentRouter,
    contents,
    adminRouter,
  )
  app.use(prefix, (req, res) =>
    res
      .status(404)
      .json({ error: { message: 'API route not found.', requestId: req.id } }),
  )
  app.get('/robots.txt', (req, res) =>
    res
      .type('text/plain')
      .send(
        'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /dashboard\nDisallow: /booking\nSitemap: ' +
          site +
          '/sitemap.xml\n',
      ),
  )
  app.get('/sitemap.xml', async (req, res) => {
    const slugs =
      mongoose.connection.readyState === 1
        ? (
            await Property.find(publicProperties)
              .select('slug')
              .limit(2000)
              .lean()
          ).map((item) => '/properties/' + item.slug)
        : []
    res
      .type('application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          [...publicPaths, ...slugs]
            .map((path) => '<url><loc>' + escape(site + path) + '</loc></url>')
            .join('') +
          '</urlset>',
      )
  })
  if (serveClient && existsSync(index)) {
    app.use(
      express.static(dist, {
        index: false,
        maxAge: production ? '1h' : 0,
        setHeaders: (res, path) => {
          if (path.includes('/assets/') || path.includes('\\assets\\'))
            res.set('Cache-Control', 'public, max-age=31536000, immutable')
        },
      }),
    )
    app.get('/{*path}', async (req, res) => {
      const slug = req.path.match(/^\/properties\/([a-z0-9-]+)$/)?.[1]
      const property = slug
        ? await Property.findOne({ slug, ...publicProperties })
            .select('name description images city locality address')
            .lean()
        : null
      const html = renderPage({
        template: await readFile(index, 'utf8'),
        path: req.path,
        site,
        brand,
        property,
      })
      res
        .status(slug && !property ? 404 : 200)
        .type('html')
        .send(html)
    })
  }
  app.use(errorHandler)
  return app
}

const app = createApp({
  serveClient: false,
  initializeDatabase: true,
})

export default app;
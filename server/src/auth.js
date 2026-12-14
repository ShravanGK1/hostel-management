import { Router } from 'express'
import { body } from 'express-validator'
import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { clientUrl, env, production } from './config.js'
import { RefreshSession, User } from './models.js'
import { ensure, send, validate } from './http.js'
import { mailEnabled, notify } from './mail.js'

const accessMs = 15 * 60 * 1000
const refreshMs = 7 * 24 * 60 * 60 * 1000
const options = {
  httpOnly: true,
  secure: production || env.COOKIE_SAMESITE === 'none',
  sameSite: env.COOKIE_SAMESITE || 'lax',
  path: '/api/v1',
}
const refreshOptions = { ...options, path: '/api/v1/auth' }
const digest = (text) => createHash('sha256').update(text).digest('hex')
const random = () => randomBytes(32).toString('hex')
const safeEqual = (a, b) =>
  typeof a === 'string' &&
  typeof b === 'string' &&
  a.length === b.length &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b))
const passwordRules = (field) =>
  body(field)
    .isString()
    .isLength({ min: 10, max: 72 })
    .bail()
    .custom((value) => Buffer.byteLength(value) <= 72)
    .withMessage('Use a password between 10 characters and 72 UTF-8 bytes.')
const validEmail = body('email')
  .isEmail()
  .bail()
  .trim()
  .toLowerCase()
  .withMessage('Enter a valid email address.')
export const phoneRule = (field) =>
  body(field)
    .isString()
    .bail()
    .trim()
    .matches(/^\+?[0-9 ()-]{7,25}$/)
    .withMessage('Enter a valid phone number.')
const tokenRule = body('token')
  .matches(/^[a-f0-9]{64}$/)
  .withMessage('This link is invalid or expired.')
const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  emailVerified: user.emailVerified,
  assignedProperties: user.assignedProperties,
})
function signed(value, secret, ttl) {
  return jwt.sign(value, secret, {
    algorithm: 'HS256',
    issuer: 'staynest',
    expiresIn: ttl,
  })
}
function claims(token, secret) {
  if (!token || !secret) return null
  try {
    return jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: 'staynest',
    })
  } catch {
    return null
  }
}
async function sessionFor(user, res) {
  const csrfToken = random()
  const authToken = signed(
    { sub: String(user._id), version: user.tokenVersion, csrf: csrfToken },
    env.JWT_ACCESS_SECRET,
    accessMs / 1000,
  )
  const refresh = signed(
    { sub: String(user._id), jti: randomUUID() },
    env.JWT_REFRESH_SECRET,
    refreshMs / 1000,
  )
  await RefreshSession.create({
    user: user._id,
    tokenHash: digest(refresh),
    expiresAt: new Date(Date.now() + refreshMs),
  })
  res.cookie('staynest_access', authToken, { ...options, maxAge: accessMs })
  res.cookie('staynest_refresh', refresh, {
    ...refreshOptions,
    maxAge: refreshMs,
  })
  return { user: publicUser(user), csrfToken }
}
function clear(res) {
  res.clearCookie('staynest_access', options)
  res.clearCookie('staynest_refresh', refreshOptions)
}
export async function optionalAuth(req, res, next) {
  const access = claims(req.cookies.staynest_access, env.JWT_ACCESS_SECRET)
  if (access) {
    const user = await User.findById(access.sub)
    if (user && user.tokenVersion === access.version) {
      req.user = user
      req.csrf = access.csrf
    }
  }
  next()
}
export function authenticated(req, res, next) {
  ensure(req.user, 401, 'Please sign in to continue.')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method))
    ensure(
      safeEqual(req.get('X-CSRF-Token'), req.csrf),
      403,
      'Session verification failed. Reload and try again.',
    )
  next()
}
export const allow =
  (...roles) =>
  (req, res, next) => {
    ensure(
      roles.includes(req.user.role),
      403,
      'You do not have permission to perform this action.',
    )
    next()
  }
export const staff = [authenticated, allow('admin', 'manager')]
function link(route, token) {
  return new URL(route + '?token=' + token, clientUrl).href
}
export const authRouter = Router()
authRouter.post(
  '/register',
  body('name')
    .isString()
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Enter your full name.'),
  validEmail,
  passwordRules('password'),
  phoneRule('phone').optional({ values: 'falsy' }),
  validate,
  async (req, res) => {
    const { name, email, password, phone } = req.body
    const token = random()
    console.log('token', token)
    const user = await User.create({
      name,
      email,
      phone,
      passwordHash: await bcrypt.hash(password, 12),
      verificationHash: digest(token),
      verificationExpires: new Date(Date.now() + 86400000),
    })
    const session = await sessionFor(user, res)
    send(res, { ...session, verificationPending: mailEnabled }, 201)
    void notify(email, 'Verify your email', link('/verify-email', token))
  },
)
authRouter.post(
  '/login',
  validEmail,
  passwordRules('password'),
  validate,
  async (req, res) => {
    const user = await User.findOne({ email: req.body.email }).select(
      '+passwordHash',
    )
    const fallback =
      '$2b$12$QfnnmfH4nh2owYhZkHTnLu0FfoE4L0swAsxJEjftMtMW8kzjaKV7K'
    const valid = await bcrypt.compare(
      req.body.password,
      user?.passwordHash || fallback,
    )
    ensure(user && valid, 401, 'Email or password is incorrect.')
    send(res, await sessionFor(user, res))
  },
)
authRouter.post('/refresh', async (req, res) => {
  const token = req.cookies.staynest_refresh
  const refresh = claims(token, env.JWT_REFRESH_SECRET)
  ensure(refresh, 401, 'Your session has expired.')
  const old = await RefreshSession.findOneAndDelete({
    user: refresh.sub,
    tokenHash: digest(token),
    expiresAt: { $gt: new Date() },
  })
  ensure(old, 401, 'Your session has expired.')
  const user = await User.findById(refresh.sub)
  ensure(user, 401, 'Your session has expired.')
  send(res, await sessionFor(user, res))
})
authRouter.post('/logout', async (req, res) => {
  const token = req.cookies.staynest_refresh
  if (token) await RefreshSession.deleteOne({ tokenHash: digest(token) })
  clear(res)
  send(res, { signedOut: true })
})
authRouter.get('/me', authenticated, (req, res) =>
  send(res, { user: publicUser(req.user), csrfToken: req.csrf }),
)
authRouter.post('/forgot-password', validEmail, validate, async (req, res) => {
  ensure(
    mailEnabled,
    503,
    'Password recovery email is unavailable. Contact the property team.',
  )
  const token = random()
  const user = await User.findOneAndUpdate(
    { email: req.body.email },
    {
      $set: {
        resetHash: digest(token),
        resetExpires: new Date(Date.now() + 30 * 60000),
      },
    },
  )
  if (user)
    void notify(
      user.email,
      'Reset your password',
      link('/reset-password', token),
    )
  send(res, { sent: true })
})
authRouter.post(
  '/reset-password',
  tokenRule,
  passwordRules('password'),
  validate,
  async (req, res) => {
    const user = await User.findOneAndUpdate(
      { resetHash: digest(req.body.token), resetExpires: { $gt: new Date() } },
      {
        $set: { passwordHash: await bcrypt.hash(req.body.password, 12) },
        $inc: { tokenVersion: 1 },
        $unset: { resetHash: 1, resetExpires: 1 },
      },
    )
    ensure(user, 422, 'This link is invalid or expired.')
    await RefreshSession.deleteMany({ user: user._id })
    clear(res)
    send(res, { reset: true })
  },
)
authRouter.post('/verify-email', tokenRule, validate, async (req, res) => {
  const user = await User.findOneAndUpdate(
    {
      verificationHash: digest(req.body.token),
      verificationExpires: { $gt: new Date() },
    },
    {
      $set: { emailVerified: true },
      $unset: { verificationHash: 1, verificationExpires: 1 },
    },
  )
  ensure(user, 422, 'This link is invalid or expired.')
  send(res, { verified: true })
})
authRouter.post('/resend-verification', authenticated, async (req, res) => {
  ensure(mailEnabled, 503, 'Email verification service is unavailable.')
  ensure(!req.user.emailVerified, 409, 'Your email is already verified.')
  const token = random()
  await User.updateOne(
    { _id: req.user._id },
    {
      $set: {
        verificationHash: digest(token),
        verificationExpires: new Date(Date.now() + 86400000),
      },
    },
  )
  ensure(
    await notify(
      req.user.email,
      'Verify your email',
      link('/verify-email', token),
    ),
    503,
    'Unable to deliver the verification email.',
  )
  send(res, { sent: true })
})
authRouter.patch(
  '/profile',
  authenticated,
  body('name')
    .isString()
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Enter your full name.'),
  phoneRule('phone').optional({ values: 'falsy' }),
  validate,
  async (req, res) => {
    req.user.name = req.body.name
    req.user.phone = req.body.phone || ''
    await req.user.save()
    send(res, { user: publicUser(req.user) })
  },
)
authRouter.post(
  '/change-password',
  authenticated,
  passwordRules('password'),
  passwordRules('currentPassword'),
  validate,
  async (req, res) => {
    const user = await User.findById(req.user._id).select('+passwordHash')
    ensure(
      await bcrypt.compare(req.body.currentPassword, user.passwordHash),
      422,
      'Your current password is incorrect.',
    )
    user.passwordHash = await bcrypt.hash(req.body.password, 12)
    user.tokenVersion += 1
    await user.save()
    await RefreshSession.deleteMany({ user: user._id })
    send(res, await sessionFor(user, res))
  },
)

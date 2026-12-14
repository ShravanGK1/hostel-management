import { validationResult } from 'express-validator'
import mongoose from 'mongoose'
import { logger } from './config.js'
import { AuditLog } from './models.js'

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}
export function ensure(value, status, message) {
  if (!value) throw new HttpError(status, message)
  return value
}
export function send(res, data, status = 200) {
  return res.status(status).json({ data })
}
export function validate(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty())
    return next(
      new HttpError(
        422,
        errors.array({ onlyFirstError: true })[0].msg,
        errors
          .array({ onlyFirstError: true })
          .map(({ path, msg }) => ({ field: path, message: msg })),
      ),
    )
  next()
}
export const id = (value) => {
  ensure(
    typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value),
    422,
    'Invalid record identifier.',
  )
  return new mongoose.Types.ObjectId(value)
}
export const clean = (value) => {
  if (Array.isArray(value)) return value.map(clean)
  if (value && typeof value === 'object') {
    const cleanValue = {}
    for (const [key, entry] of Object.entries(value)) {
      ensure(
        !key.startsWith('$') &&
          !key.includes('.') &&
          !['__proto__', 'constructor', 'prototype'].includes(key),
        400,
        'Unsupported input key.',
      )
      cleanValue[key] = clean(entry)
    }
    return cleanValue
  }
  return value
}
export const take = (source, keys) =>
  Object.fromEntries(
    keys
      .filter((key) => Object.hasOwn(source, key))
      .map((key) => [key, source[key]]),
  )
export const pattern = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export function paging(query, max = 100) {
  const page = Math.max(1, Math.min(1000, Number.parseInt(query.page, 10) || 1))
  const limit = Math.min(
    max,
    Math.max(1, Number.parseInt(query.limit, 10) || 20),
  )
  return { page, limit, skip: (page - 1) * limit }
}
export async function list(Model, filter, query, options = {}) {
  const { page, limit, skip } = paging(query)
  let cursor = Model.find(filter)
    .sort(options.sort || { createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
  if (options.populate) cursor = cursor.populate(options.populate)
  const [items, total] = await Promise.all([
    cursor.lean(),
    Model.countDocuments(filter),
  ])
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) }
}
export const audit = (actor, action, resource, target, session) =>
  AuditLog.create(
    [{ actor: actor._id, action, resource, target: String(target || '') }],
    { session },
  )
export const propertyScope = (user) =>
  user.role === 'manager' ? { property: { $in: user.assignedProperties } } : {}
export function checkScope(user, property) {
  if (user.role === 'manager')
    ensure(
      user.assignedProperties.some(
        (value) => String(value) === String(property),
      ),
      403,
      'This property is outside your assignment.',
    )
}
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  const status =
    error.status ||
    (error.code === 11000
      ? 409
      : error.name === 'ValidationError' ||
          error.name === 'CastError' ||
          error.name === 'StrictModeError'
        ? 422
        : error.code === 'LIMIT_FILE_SIZE'
          ? 413
          : 500)
  const message =
    status === 500
      ? 'The server could not complete your request.'
      : error.code === 11000
        ? 'This record conflicts with an existing entry.'
        : error.message
  if (status >= 500)
    logger.error(
      { name: error.name, code: error.code, path: req.path, requestId: req.id },
      'Request failed',
    )
  res
    .status(status)
    .json({ error: { message, details: error.details, requestId: req.id } })
}

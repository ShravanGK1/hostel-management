export function portalAccess({ user, loading }, staff = false) {
  if (loading) return 'loading'
  if (!user) return 'login'
  if (staff && !['admin', 'manager'].includes(user.role)) return 'resident'
  return 'allow'
}
export const emailRules = {
  required: 'Please fill out this field.',
  pattern: {
    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    message: 'Enter a valid email address.',
  },
}
export const passwordRules = {
  required: 'Please fill out this field.',
  minLength: { value: 10, message: 'Use at least 10 characters.' },
  validate: (value) =>
    new TextEncoder().encode(value).length <= 72 || 'Use up to 72 UTF-8 bytes.',
}

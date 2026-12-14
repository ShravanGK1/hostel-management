import axios from 'axios'
import { useEffect, useState } from 'react'
import { createAsyncThunk, createSlice, configureStore } from '@reduxjs/toolkit'
import {
  branchCatalog,
  gallery,
  faqs,
  amenities,
  previewSearch,
  roomRates,
} from './catalog'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true,
  timeout: 8000,
})
let csrf
let refreshInFlight
const updateCsrf = (response) => {
  if (response.data?.data?.csrfToken) csrf = response.data.data.csrfToken
}
api.interceptors.request.use((request) => {
  if (csrf) request.headers['X-CSRF-Token'] = csrf
  return request
})
api.interceptors.response.use(
  (response) => {
    updateCsrf(response)
    return response
  },
  async (error) => {
    const req = error.config
    if (
      error.response?.status !== 401 ||
      !req ||
      req.retried ||
      /\/auth\/(login|register|refresh|logout)/.test(req.url)
    )
      throw error
    req.retried = true
    refreshInFlight ||= api.post('/auth/refresh').finally(() => {
      refreshInFlight = null
    })
    await refreshInFlight
    return api(req)
  },
)
export const message = (error) =>
  error?.response?.data?.error?.message ||
  (error?.code === 'ECONNABORTED'
    ? 'The server took too long to respond. Please try again.'
    : error?.message || 'Something went wrong. Please try again.')
export const request = (method, url, data, options = {}) =>
  api({ method, url, data, ...options }).then((r) => r.data.data)
const canPreview =
  import.meta.env.VITE_DEMO_PREVIEW === 'true' || import.meta.env.DEV
function demoResponse(path) {
  const [base, query = ''] = path.split('?')
  if (base === '/properties/featured') return branchCatalog
  if (base === '/properties') return previewSearch(new URLSearchParams(query))
  if (base === '/gallery') return gallery
  if (base === '/faqs') return faqs
  if (base === '/amenities')
    return amenities.map(([name, description]) => ({ name, description }))
  if (base === '/testimonials') return []
  if (base === '/settings') return {}
  if (/^\/properties\/[^/]+$/.test(base)) {
    const p = branchCatalog.find((item) => item.slug === base.split('/').at(-1))
    if (p)
      return {
        property: p,
        reviews: [],
        similar: branchCatalog.filter((item) => item._id !== p._id),
        roomRates,
        faqs,
      }
  }
}
export function useData(path, { preview = false } = {}) {
  const [state, setState] = useState({
    path,
    data: null,
    error: '',
    loading: !!path,
  })
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!path) return undefined
    const ctrl = new AbortController()
    setState({ path, data: null, error: '', loading: true })
    request('get', path, undefined, { signal: ctrl.signal })
      .then((data) => setState({ path, data, error: '', loading: false }))
      .catch((error) => {
        if (ctrl.signal.aborted) return
        const fallback =
          canPreview &&
          preview &&
          (!error.response || error.response.status >= 500)
            ? demoResponse(path)
            : undefined
        setState(
          fallback !== undefined
            ? { path, data: fallback, error: '', loading: false, demo: true }
            : { path, data: null, error: message(error), loading: false },
        )
      })
    return () => ctrl.abort()
  }, [path, preview, revision])
  return {
    ...(state.path === path
      ? state
      : { data: null, error: '', loading: !!path }),
    reload: () => setRevision((value) => value + 1),
  }
}
export const restore = createAsyncThunk('auth/restore', () =>
  request('get', '/auth/me'),
)
const auth = createSlice({
  name: 'auth',
  initialState: { user: null, loading: true },
  reducers: {
    setUser(state, action) {
      state.user = action.payload
      state.loading = false
    },
  },
  extraReducers: (builder) =>
    builder
      .addCase(restore.fulfilled, (state, action) => {
        state.user = action.payload.user
        state.loading = false
      })
      .addCase(restore.rejected, (state) => {
        state.user = null
        state.loading = false
      }),
})
export const { setUser } = auth.actions
export const store = configureStore({ reducer: { auth: auth.reducer } })
let toastId = 0
export function toast(text, kind = 'success') {
  window.dispatchEvent(
    new CustomEvent('staynest-toast', {
      detail: { text, kind, id: ++toastId },
    }),
  )
}

import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '@/lib/api/client'
import { getFreshIdToken } from '@/lib/firebase'

vi.mock('@/lib/firebase', () => ({ getFreshIdToken: vi.fn() }))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe('browser API retries', () => {
  it('refreshes credentials once and uses the returned token for a single retry', async () => {
    vi.stubGlobal('window', {})
    vi.mocked(getFreshIdToken).mockResolvedValueOnce('first').mockResolvedValueOnce('second')
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
    vi.stubGlobal('fetch', fetch)
    await expect(apiFetch('/payments/status', { auth: 'required' })).rejects.toMatchObject({
      status: 401,
    })
    expect(getFreshIdToken).toHaveBeenCalledTimes(2)
    expect(getFreshIdToken).toHaveBeenLastCalledWith(true)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1][1].headers['id-token']).toBe('second')
  })

  it('does not send a private request without credentials', async () => {
    vi.stubGlobal('window', {})
    vi.mocked(getFreshIdToken).mockResolvedValueOnce(null)
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    await expect(apiFetch('/sandbox/', { auth: 'required' })).rejects.toMatchObject({ status: 401 })
    expect(fetch).not.toHaveBeenCalled()
  })
})

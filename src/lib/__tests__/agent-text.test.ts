import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { NextRequest } from 'next/server'
import { afterEach, expect, it, vi } from 'vitest'
import { config, middleware } from '@/middleware'

afterEach(() => vi.unstubAllGlobals())

it('routes the public text paths and leaves the player and uploads alone', () => {
  const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url })
  for (const url of ['/llms.txt', '/yt/test_1.md', '/ap/12-34.md', '/x/123.md', '/sp/abc.md', '/tw/123.md']) {
    expect(matches(url)).toBe(true)
  }
  for (const url of ['/up/private.md', '/yt/test?t=862', '/login', '/arc/a.md']) {
    expect(matches(url)).toBe(false)
  }
})

it('forwards no account data, parameters or cookies', async () => {
  const send = vi.fn<(url: URL, options: RequestInit) => Promise<Response>>().mockResolvedValue(new Response('# Test'))
  vi.stubGlobal('fetch', send)
  const response = await middleware(new NextRequest('https://alphy.app/yt/test.md?secret=a', {
    headers: { authorization: 'Bearer example', cookie: 'private=value' },
  }))
  expect(response.headers.get('content-type')).toContain('text/markdown')
  expect(await response.text()).toBe('# Test')
  const [url, options] = send.mock.calls[0]
  expect(url.pathname + url.search).toBe('/yt/test.md')
  expect(options.headers).toBeUndefined()
})

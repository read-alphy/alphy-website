import { NextRequest, NextResponse } from 'next/server'

// Keep normal recording pages on the existing App Router path.
export const config = {
  matcher: ['/llms.txt', '/:kind(yt|sp|x|ap|tw)/:key.md'],
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname
  if (path !== '/llms.txt' && !/^\/(yt|sp|x|ap|tw)\/[a-zA-Z0-9_-]{1,200}\.md$/.test(path)) {
    return NextResponse.next()
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
  }

  const origin = process.env.ALPHY_AGENT_ORIGIN ||
    (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8765' : 'https://mcp.alphy.app')
  try {
    // Forward only the validated path. Do not forward cookies or authorization.
    const response = await fetch(new URL(path, origin), {
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return new Response(null, { status: response.status === 404 ? 404 : 503 })
    return new Response(request.method === 'HEAD' ? null : response.body, {
      headers: {
        'Content-Type': path === '/llms.txt' ? 'text/plain; charset=utf-8' : 'text/markdown; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response(null, { status: 503 })
  }
}

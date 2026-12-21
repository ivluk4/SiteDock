import { describe, expect, test } from 'bun:test'
import {
  buildWebSearchUrl,
  canonicalizeUrlForDuplicate,
  checkSiteStatus,
  cleanTrackingParams,
  extractHtmlTitle,
  findDuplicateGroups,
  findReplacementDomains,
  getCandidateTlds,
  isDomainExcluded,
  isParkingPage,
  normalizeTldList,
  parseDomainParts,
  replaceUrlDomain,
} from '@/lib/site-health'
import type { BookmarkRecord } from '@/states/bookmarks'

describe('parseDomainParts', () => {
  test('parses standard domain, subdomain, and path', () => {
    expect(parseDomainParts('https://www.example.com/news?p=1')).toEqual({
      protocol: 'https:',
      subdomain: 'www',
      domainStem: 'example',
      tld: 'com',
      port: '',
      pathWithQuery: '/news?p=1',
    })
  })

  test('parses multi-level public suffixes like .com.vn and .co.nz', () => {
    expect(parseDomainParts('https://site.co.nz/watch')?.tld).toBe('co.nz')
    expect(parseDomainParts('https://site.co.nz/watch')?.domainStem).toBe('site')
    expect(parseDomainParts('https://sub.news.com.vn/')?.tld).toBe('com.vn')
    expect(parseDomainParts('https://sub.news.com.vn/')?.domainStem).toBe('news')
  })

  test('skips localhost and IP addresses', () => {
    expect(parseDomainParts('http://localhost:3000')).toBeNull()
    expect(parseDomainParts('http://192.168.1.1/admin')).toBeNull()
  })
})

describe('getCandidateTlds & normalizeTldList', () => {
  test('prioritizes custom TLDs, excludes current TLD, and includes .nz', () => {
    const tlds = getCandidateTlds('com', normalizeTldList('.la, .bz, .com'))
    expect(tlds[0]).toBe('la')
    expect(tlds[1]).toBe('bz')
    expect(tlds).not.toContain('com')
    expect(tlds).toContain('nz')
  })
})

describe('URL cleaning & duplicates', () => {
  test('strips tracking query parameters', () => {
    expect(cleanTrackingParams('https://example.com/post?id=5&utm_source=x&fbclid=abc')).toBe(
      'https://example.com/post?id=5',
    )
  })

  test('replaces only the domain while preserving original path and query', () => {
    expect(
      replaceUrlDomain(
        'https://oldsite.com/article/chapter-1?page=2',
        'https://newsite.io/welcome?utm_source=x',
      ),
    ).toBe('https://newsite.io/article/chapter-1?page=2')
  })

  test('groups duplicate bookmarks after canonicalization', () => {
    const make = (id: string, url: string): BookmarkRecord => ({
      id,
      listId: 'l1',
      url,
      title: id,
      icon: '',
      createdAt: '',
      updatedAt: '',
      json: {},
    })
    const groups = findDuplicateGroups([
      make('1', 'https://www.example.com/page/?utm_medium=social'),
      make('2', 'http://example.com/page'),
      make('3', 'https://other.org/'),
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0].items.map((i) => i.id)).toEqual(['1', '2'])
    expect(canonicalizeUrlForDuplicate('https://www.example.com/')).toBe('example.com')
  })
})

describe('HTML & exclusions', () => {
  test('extracts decoded title and detects parking pages', () => {
    const title = extractHtmlTitle('<html><head><title>News &amp; Media</title></head></html>')
    expect(title).toBe('News & Media')
    expect(isParkingPage('Example.com - This domain is for sale')).toBe(true)
    expect(isParkingPage('News & Media')).toBe(false)
  })

  test('matches excluded domains including subdomains', () => {
    expect(isDomainExcluded('https://sub.intranet.local/a', ['intranet.local'])).toBe(true)
    expect(isDomainExcluded('https://example.com', ['other.com'])).toBe(false)
  })

  test('builds web search fallback URL', () => {
    expect(buildWebSearchUrl('https://deadsite.xyz/home')).toBe('https://duckduckgo.com/?q=deadsite')
  })

  test('deduplicates replacement domains that redirect to the same final URL', async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = (async () =>
      new Response('<html><head><title>Vercel</title></head></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })) as unknown as typeof fetch

    try {
      // Simulate every candidate redirecting to https://vercel.com/
      globalThis.fetch = (async () => {
        const res = new Response('<html><head><title>Vercel</title></head></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        })
        Object.defineProperty(res, 'url', { value: 'https://vercel.com/' })
        return res
      }) as unknown as typeof fetch

      const emitted: string[] = []
      const candidates = await findReplacementDomains('https://vercel.dev/', {
        concurrency: 2,
        onCandidate: (c) => emitted.push(c.url),
      })

      expect(candidates).toHaveLength(1)
      expect(candidates[0].url).toBe('https://vercel.com/')
      expect(emitted).toEqual(['https://vercel.com/'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test('filters out redirects to unrelated domain stems or subdomains', async () => {
    const originalFetch = globalThis.fetch
    let call = 0
    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const reqUrl = String(input)
        call += 1
        const res = new Response('<html><head><title>Site</title></head></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        })
        if (reqUrl.includes('x.io')) {
          Object.defineProperty(res, 'url', { value: 'https://roddenberry.x.io/' })
        } else if (reqUrl.includes('x.net')) {
          Object.defineProperty(res, 'url', { value: 'https://spacexsi.com/' })
        } else if (reqUrl.includes('x.org')) {
          Object.defineProperty(res, 'url', { value: 'https://www.x.org/' })
        } else {
          return new Response('', { status: 404 })
        }
        return res
      }) as unknown as typeof fetch

      const candidates = await findReplacementDomains('https://x.com/', {
        customTlds: ['io', 'net', 'org'],
        concurrency: 2,
      })

      expect(call).toBeGreaterThan(0)
      expect(candidates.map((c) => c.url)).toEqual(['https://www.x.org/'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test('treats HTTP 103 Early Hints as alive in checkSiteStatus', async () => {
    const originalFetch = globalThis.fetch
    try {
      globalThis.fetch = (async () =>
        ({
          status: 103,
          url: 'https://x.com/',
          headers: new Headers(),
          text: async () => '',
        }) as unknown as Response) as unknown as typeof fetch

      const result = await checkSiteStatus('b1', 'https://x.com/')
      expect(result.status).toBe('alive')
      expect(result.httpStatus).toBe(103)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test('falls back to GET when HEAD throws a network error', async () => {
    const originalFetch = globalThis.fetch
    try {
      globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === 'HEAD') {
          throw new TypeError('Network request failed')
        }
        return new Response('<html><head><title>TikTok</title></head></html>', {
          status: 403,
          headers: { 'content-type': 'text/html' },
        })
      }) as unknown as typeof fetch

      const result = await checkSiteStatus('b2', 'https://www.tiktok.com/')
      expect(result.status).toBe('blocked_suspect')
      expect(result.httpStatus).toBe(403)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test('ranks matching title and domain above blank or unrelated candidates', async () => {
    const originalFetch = globalThis.fetch
    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const reqUrl = String(input)
        const host = new URL(reqUrl).hostname
        if (host === 'vercel.to') {
          return new Response('', { status: 200, headers: { 'content-type': 'text/html' } })
        }
        if (host === 'vercel.site') {
          return new Response('<html><head><title>Unrelated Parking</title></head></html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          })
        }
        if (host === 'vercel.com') {
          return new Response(
            '<html><head><title>Agentic Infrastructure - Vercel</title></head></html>',
            { status: 200, headers: { 'content-type': 'text/html' } },
          )
        }
        return new Response('', { status: 404 })
      }) as unknown as typeof fetch

      const candidates = await findReplacementDomains('https://vercel.dev/', {
        originalTitle: 'Vercel (sai đuôi)',
        customTlds: ['to', 'site', 'com'],
        concurrency: 3,
      })

      expect(candidates.map((c) => c.url)).toEqual(['https://vercel.com/'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test('filters out unrelated short-stem TLD collisions and finds rebranded domain via search', async () => {
    const originalFetch = globalThis.fetch
    let probedObscureTld = false
    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const urlStr = String(input)
        const parsed = new URL(urlStr)
        if (parsed.hostname === 'www.bing.com') {
          return new Response(
            '<a href="https://twitter.com/">Twitter</a><a href="https://en.wikipedia.org/wiki/Twitter">Wiki</a>',
            { status: 200, headers: { 'content-type': 'text/html' } },
          )
        }
        if (parsed.hostname === 'x.to' || parsed.hostname === 'x.tech') {
          return new Response('<html><head><title>x.tech holding</title></head></html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          })
        }
        if (parsed.hostname === 'x.xyz') {
          probedObscureTld = true
        }
        if (parsed.hostname === 'twitter.com') {
          return new Response(
            '<html><head><title>Twitter / Social</title><meta property="og:site_name" content="Twitter"></head></html>',
            { status: 200, headers: { 'content-type': 'text/html' } },
          )
        }
        return new Response('', { status: 404 })
      }) as unknown as typeof fetch

      const candidates = await findReplacementDomains('https://x.com/', {
        originalTitle: 'X (Twitter)',
        concurrency: 4,
      })

      expect(probedObscureTld).toBe(true)
      expect(candidates.map((c) => c.url)).toEqual(['https://twitter.com/'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test('stops early in Phase 1 when a strong match is found', async () => {
    const originalFetch = globalThis.fetch
    let probedPhase2 = false
    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const host = new URL(String(input)).hostname
        if (host === 'vercel.com') {
          return new Response(
            '<html><head><title>Vercel: Build and deploy</title></head></html>',
            { status: 200, headers: { 'content-type': 'text/html' } },
          )
        }
        if (host === 'vercel.xyz' || host === 'vercel.zw') {
          probedPhase2 = true
        }
        return new Response('', { status: 404 })
      }) as unknown as typeof fetch

      const candidates = await findReplacementDomains('https://vercel.dev/', {
        originalTitle: 'Vercel',
        concurrency: 4,
      })

      expect(probedPhase2).toBe(false)
      expect(candidates.map((c) => c.url)).toEqual(['https://vercel.com/'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  test('detects 403 bot-blocked primary domain and filters Spaceship/Uzbek parking pages', async () => {
    expect(isParkingPage('medium.tv for sale | Spaceship.com')).toBe(true)
    expect(isParkingPage('REDDIT.UZ - SAYT SOTILADI!')).toBe(true)

    const originalFetch = globalThis.fetch
    try {
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const host = new URL(String(input)).hostname
        if (host === 'www.reddit.com') {
          return new Response('<html><head><title>Blocked</title></head></html>', {
            status: 403,
            headers: { 'content-type': 'text/html' },
          })
        }
        return new Response('', { status: 404 })
      }) as unknown as typeof fetch

      const candidates = await findReplacementDomains('https://www.reddit.org/', {
        originalTitle: 'Reddit (sai đuôi)',
        concurrency: 4,
      })

      expect(candidates.some((c) => c.url === 'https://www.reddit.com/' && c.blockedSuspect)).toBe(true)
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})

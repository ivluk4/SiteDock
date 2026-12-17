import { getUserAgent } from '@/lib/useragent'
import { normalizeUrlInput } from '@/lib/url'
import type { BookmarkRecord } from '@/states/bookmarks'

export type SiteHealthStatus = 'idle' | 'checking' | 'alive' | 'redirected' | 'blocked_suspect' | 'dead'

export interface SiteCheckResult {
  bookmarkId: string
  url: string
  status: SiteHealthStatus
  httpStatus?: number
  finalUrl?: string
  title?: string
  error?: string
  checkedAt: number
}

export interface DomainCandidate {
  url: string
  tld: string
  httpStatus: number
  title?: string
  blockedSuspect?: boolean
}

export interface ParsedDomainParts {
  protocol: string
  subdomain: string
  domainStem: string
  tld: string
  port: string
  pathWithQuery: string
}

export interface DuplicateGroup {
  key: string
  items: BookmarkRecord[]
}

const MULTI_LEVEL_SUFFIXES = new Set([
  'com.vn', 'net.vn', 'org.vn', 'edu.vn', 'gov.vn', 'info.vn', 'biz.vn',
  'co.uk', 'org.uk', 'me.uk', 'ac.uk', 'gov.uk',
  'com.au', 'net.au', 'org.au', 'edu.au',
  'co.jp', 'ne.jp', 'or.jp', 'ac.jp',
  'co.kr', 'or.kr', 'ne.kr',
  'co.nz', 'org.nz', 'net.nz',
  'com.tw', 'org.tw', 'idv.tw',
  'com.hk', 'org.hk', 'net.hk',
  'com.sg', 'org.sg', 'net.sg',
  'com.cn', 'net.cn', 'org.cn',
  'com.br', 'com.mx', 'com.tr', 'com.ua', 'com.my', 'com.ph',
  'co.id', 'co.th', 'co.in', 'co.za',
])

export const TIER1_TLDS = [
  'com', 'net', 'org', 'io', 'co', 'cc', 'tv', 'me', 'info', 'xyz',
  'pro', 'vip', 'live', 'gg', 'to', 'vn', 'com.vn', 'site', 'online',
  'club', 'app', 'dev', 'ai', 'top', 'biz', 'icu', 'fun', 'win', 'store', 'tech',
]

export const TIER2_TLDS = [
  'nz', 'co.nz', 'au', 'com.au', 'uk', 'co.uk', 'us', 'ca', 'de', 'fr',
  'jp', 'kr', 'sg', 'tw', 'hk', 'cn', 'ru', 'eu', 'in', 'id',
  'th', 'my', 'ph', 'la', 'bz', 'ac', 'ag', 'am', 'at', 'be',
  'br', 'ch', 'cl', 'cz', 'dk', 'es', 'fi', 'fm', 'gs', 'hu',
  'ie', 'il', 'im', 'is', 'it', 'li', 'lt', 'lu', 'lv', 'md',
  'mn', 'ms', 'mu', 'mx', 'nl', 'no', 'nu', 'pe', 'pl', 'pm',
  'pt', 're', 'ro', 'rs', 'sc', 'se', 'sh', 'si', 'sk', 'so',
  'sr', 'st', 'sx', 'tc', 'tf', 'tk', 'tl', 'tm', 'tn', 'tr',
  'ua', 'ug', 'uy', 'uz', 'vc', 'vg', 'wf', 'ws', 'yt',
  'space', 'world', 'zone', 'stream', 'watch', 'click', 'link', 'one',
  'mobi', 'asia', 'name', 'pw', 'su', 'cx',
]

const TRACKING_PARAMS = new Set([
  'fbclid', 'gclid', 'yclid', 'dclid', 'msclkid', 'mc_cid', 'mc_eid',
  'igshid', 'si', '_ga', '_gl', 'ref_src', 'spm', 'from',
])

const PARKING_KEYWORDS = [
  'domain for sale',
  'buy this domain',
  'this domain is for sale',
  'domain is parked',
  'parked domain',
  'godaddy',
  'sedo',
  'dan.com',
  'afternic',
  'parkingcrew',
  'bodis',
  'hugedomains',
  'namecheap parking',
]

function isIpOrLocalhost(host: string): boolean {
  if (host === 'localhost' || host.endsWith('.local')) return true
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true
  if (host.includes(':')) return true
  return false
}

export function cleanTrackingParams(rawUrl: string): string {
  const normalized = normalizeUrlInput(rawUrl)
  if (!normalized) return rawUrl
  try {
    const parsed = new URL(normalized)
    const keys = [...parsed.searchParams.keys()]
    for (const key of keys) {
      const lower = key.toLowerCase()
      if (lower.startsWith('utm_') || TRACKING_PARAMS.has(lower)) {
        parsed.searchParams.delete(key)
      }
    }
    return parsed.toString()
  } catch {
    return normalized
  }
}

export function replaceUrlDomain(originalUrl: string, newDomainSourceUrl: string): string {
  const origNorm = normalizeUrlInput(originalUrl)
  const nextNorm = normalizeUrlInput(newDomainSourceUrl)
  if (!origNorm || !nextNorm) return cleanTrackingParams(newDomainSourceUrl)
  try {
    const orig = new URL(origNorm)
    const next = new URL(nextNorm)
    const merged = `${next.protocol}//${next.host}${orig.pathname}${orig.search}${orig.hash}`
    return cleanTrackingParams(merged)
  } catch {
    return cleanTrackingParams(newDomainSourceUrl)
  }
}

function isAuthRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    const host = parsed.hostname.toLowerCase()
    const path = parsed.pathname.toLowerCase()
    if (
      host.startsWith('accounts.') ||
      host.startsWith('login.') ||
      host.startsWith('auth.') ||
      host.startsWith('sso.') ||
      host.startsWith('signin.')
    ) {
      return true
    }
    return /\/(signin|sign-in|login|log-in|auth|oauth|sso|accounts)\b/.test(path)
  } catch {
    return false
  }
}

export function normalizeHost(host: string): string {
  return host.toLowerCase().replace(/^www\./, '')
}

// m.facebook.com / mobile.x.com are the same site, not a domain change.
function stripMobileHost(host: string): string {
  return host.replace(/^(m|mobile|touch)\./, '')
}

export function canonicalizeUrlForDuplicate(rawUrl: string): string {
  const cleaned = cleanTrackingParams(rawUrl)
  try {
    const parsed = new URL(cleaned)
    const host = normalizeHost(parsed.hostname)
    const path = parsed.pathname.replace(/\/+$/, '') || ''
    return `${host}${parsed.port ? `:${parsed.port}` : ''}${path}${parsed.search}`
  } catch {
    return cleaned.toLowerCase().replace(/\/+$/, '')
  }
}

export function parseDomainParts(rawUrl: string): ParsedDomainParts | null {
  const normalized = normalizeUrlInput(rawUrl)
  if (!normalized) return null
  try {
    const parsed = new URL(normalized)
    const hostname = parsed.hostname.toLowerCase()
    if (!hostname || isIpOrLocalhost(hostname)) return null

    const labels = hostname.split('.').filter(Boolean)
    if (labels.length < 2) return null

    let tld = labels[labels.length - 1]
    let stemIndex = labels.length - 2
    if (labels.length >= 3) {
      const twoPart = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`
      if (MULTI_LEVEL_SUFFIXES.has(twoPart)) {
        tld = twoPart
        stemIndex = labels.length - 3
      }
    }
    if (stemIndex < 0) return null

    const domainStem = labels[stemIndex]
    if (!/^[a-z0-9-]+$/i.test(domainStem)) return null

    const subdomain = labels.slice(0, stemIndex).join('.')
    return {
      protocol: parsed.protocol || 'https:',
      subdomain,
      domainStem,
      tld,
      port: parsed.port ? `:${parsed.port}` : '',
      pathWithQuery: `${parsed.pathname}${parsed.search}${parsed.hash}`,
    }
  } catch {
    return null
  }
}

export function normalizeTldList(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(/[\s,;]+/)
        .map((item) => item.trim().toLowerCase().replace(/^\.+/, ''))
        .filter((item) => /^[a-z0-9]+(?:\.[a-z0-9]+)?$/.test(item)),
    ),
  )
}

export function getCandidateTlds(currentTld: string, customTlds: string[] = []): string[] {
  const current = currentTld.toLowerCase().replace(/^\.+/, '')
  const seen = new Set<string>([current])
  const result: string[] = []
  for (const tld of [...customTlds, ...TIER1_TLDS, ...TIER2_TLDS]) {
    const clean = tld.toLowerCase().replace(/^\.+/, '')
    if (!clean || seen.has(clean)) continue
    seen.add(clean)
    result.push(clean)
  }
  return result
}

export function extractHtmlTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!match) return undefined
  const decoded = match[1]
    .replace(/\s+/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim()
  return decoded || undefined
}

export function isParkingPage(title?: string, htmlSnippet = ''): boolean {
  const hay = `${title || ''}\n${htmlSnippet.slice(0, 4096)}`.toLowerCase()
  return PARKING_KEYWORDS.some((kw) => hay.includes(kw))
}

function isCloudflareChallenge(status: number, headers: Headers, title?: string, htmlSnippet = ''): boolean {
  if (status !== 403 && status !== 503 && status !== 429) return false
  const server = (headers.get('server') || '').toLowerCase()
  const hasCf = headers.has('cf-ray') || server.includes('cloudflare')
  const bodyHay = `${title || ''} ${htmlSnippet.slice(0, 2048)}`.toLowerCase()
  if (bodyHay.includes('just a moment') || bodyHay.includes('attention required') || bodyHay.includes('cf-browser-verification')) {
    return true
  }
  return hasCf && (status === 403 || status === 503)
}

export function isDomainExcluded(rawUrl: string, excludedDomains: string[]): boolean {
  if (!excludedDomains.length) return false
  try {
    const host = normalizeHost(new URL(normalizeUrlInput(rawUrl)).hostname)
    return excludedDomains.some((entry) => {
      const clean = normalizeHost(entry.trim())
      return clean && (host === clean || host.endsWith(`.${clean}`))
    })
  } catch {
    return false
  }
}

export async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
  signal?: AbortSignal,
): Promise<void> {
  if (!items.length || signal?.aborted) return
  let nextIndex = 0
  const limit = Math.max(1, Math.min(concurrency, items.length))
  const runners = Array.from({ length: limit }, async () => {
    while (nextIndex < items.length && !signal?.aborted) {
      const current = items[nextIndex++]
      await worker(current)
    }
  })
  await Promise.all(runners)
}

async function readTextSnippet(response: Response): Promise<string> {
  try {
    const text = await response.text()
    return text.slice(0, 16384)
  } catch {
    return ''
  }
}

async function safeFetchProbe(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  const outerSignal = init.signal
  if (outerSignal?.aborted) abort()
  else outerSignal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, timeoutMs)
  try {
    return await fetch(url, {
      ...init,
      credentials: 'omit',
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
    outerSignal?.removeEventListener('abort', abort)
  }
}

export async function checkSiteStatus(
  bookmarkId: string,
  rawUrl: string,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<SiteCheckResult> {
  const checkedAt = Date.now()
  const url = normalizeUrlInput(rawUrl)
  if (!url) {
    return { bookmarkId, url: rawUrl, status: 'dead', error: 'invalid_url', checkedAt }
  }

  const timeoutMs = options.timeoutMs ?? 6000
  const headers: Record<string, string> = {
    'User-Agent': getUserAgent('android'),
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Sec-Fetch-User': '?1',
  }

  try {
    let response = await safeFetchProbe(
      url,
      { method: 'HEAD', headers, redirect: 'follow', signal: options.signal },
      timeoutMs,
    )
    let html = ''
    let title: string | undefined

    if (
      response.status === 400 ||
      response.status === 403 ||
      response.status === 404 ||
      response.status === 405 ||
      response.status === 406 ||
      response.status === 503
    ) {
      response = await safeFetchProbe(
        url,
        {
          method: 'GET',
          headers,
          redirect: 'follow',
          signal: options.signal,
        },
        timeoutMs,
      )
      if (response.status >= 200) {
        html = await readTextSnippet(response)
        title = extractHtmlTitle(html)
      }
    }

    // 400/401/403/406/429/503 means the server responded and is reachable, but blocked
    // cookieless/automated fetch (e.g. YouTube, Facebook, TikTok, Cloudflare).
    if (
      isCloudflareChallenge(response.status, response.headers, title, html) ||
      response.status === 400 ||
      response.status === 401 ||
      response.status === 403 ||
      response.status === 406 ||
      response.status === 429 ||
      response.status === 503
    ) {
      return {
        bookmarkId,
        url,
        status: 'blocked_suspect',
        httpStatus: response.status,
        title,
        checkedAt,
      }
    }

    if (response.status >= 200 && response.status < 400) {
      const rawFinalUrl = response.url ? cleanTrackingParams(response.url) : url
      try {
        const origHost = stripMobileHost(normalizeHost(new URL(url).hostname))
        const finalHost = stripMobileHost(normalizeHost(new URL(rawFinalUrl).hostname))
        if (origHost && finalHost && origHost !== finalHost && !isAuthRedirectUrl(rawFinalUrl)) {
          return {
            bookmarkId,
            url,
            status: 'redirected',
            httpStatus: response.status,
            finalUrl: replaceUrlDomain(url, rawFinalUrl),
            title,
            checkedAt,
          }
        }
      } catch {
        // Ignore URL parsing issues for finalUrl
      }

      return {
        bookmarkId,
        url,
        status: 'alive',
        httpStatus: response.status,
        finalUrl: url,
        title,
        checkedAt,
      }
    }

    return {
      bookmarkId,
      url,
      status: 'dead',
      httpStatus: response.status,
      title,
      error: `HTTP ${response.status}`,
      checkedAt,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'network_error'
    const isAbort = (err instanceof Error && err.name === 'AbortError') || message === 'request_cancelled'
    return {
      bookmarkId,
      url,
      status: 'dead',
      error: isAbort ? 'timeout_or_aborted' : message,
      checkedAt,
    }
  }
}

export async function findReplacementDomains(
  rawUrl: string,
  options: {
    customTlds?: string[]
    concurrency?: number
    timeoutMs?: number
    signal?: AbortSignal
    onCandidate?: (candidate: DomainCandidate) => void
    onProgress?: (checked: number, total: number) => void
  } = {},
): Promise<DomainCandidate[]> {
  const parts = parseDomainParts(rawUrl)
  if (!parts) return []

  const tlds = getCandidateTlds(parts.tld, options.customTlds)
  const total = tlds.length
  const candidates: DomainCandidate[] = []
  let checked = 0

  const headers: Record<string, string> = {
    'User-Agent': getUserAgent('android'),
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  }
  const probeTimeout = options.timeoutMs ?? 2500

  await runWithConcurrency(
    tlds,
    options.concurrency ?? 15,
    async (tld) => {
      const subPrefix = parts.subdomain ? `${parts.subdomain}.` : ''
      const candidateUrl = `https://${subPrefix}${parts.domainStem}.${tld}${parts.port}`
      try {
        // Fast HEAD probe first; only fetch body snippet if the host actually responds.
        let response = await safeFetchProbe(
          candidateUrl,
          { method: 'HEAD', headers, redirect: 'follow', signal: options.signal },
          probeTimeout,
        )
        const shouldInspectBody =
          (response.status >= 200 && response.status < 400) ||
          response.status === 403 ||
          response.status === 405 ||
          response.status === 503

        if (shouldInspectBody) {
          response = await safeFetchProbe(
            candidateUrl,
            {
              method: 'GET',
              headers: { ...headers, Range: 'bytes=0-8192' },
              redirect: 'follow',
              signal: options.signal,
            },
            probeTimeout,
          )
          const html = await readTextSnippet(response)
          const title = extractHtmlTitle(html)
          const blocked = isCloudflareChallenge(response.status, response.headers, title, html)

          if ((response.status >= 200 && response.status < 400) || blocked) {
            if (!isParkingPage(title, html)) {
              const resolvedSource = response.url || candidateUrl
              const domainPreservedUrl = replaceUrlDomain(rawUrl, resolvedSource)
              const found: DomainCandidate = {
                url: domainPreservedUrl,
                tld,
                httpStatus: response.status,
                title,
                blockedSuspect: blocked,
              }
              candidates.push(found)
              options.onCandidate?.(found)
            }
          }
        }
      } catch {
        // Candidate unreachable or timed out
      } finally {
        checked += 1
        options.onProgress?.(checked, total)
      }
    },
    options.signal,
  )

  return candidates
}

export function findDuplicateGroups(bookmarks: BookmarkRecord[]): DuplicateGroup[] {
  const groups = new Map<string, BookmarkRecord[]>()
  for (const bookmark of bookmarks) {
    if (!bookmark.url) continue
    const key = canonicalizeUrlForDuplicate(bookmark.url)
    const list = groups.get(key)
    if (list) list.push(bookmark)
    else groups.set(key, [bookmark])
  }
  return [...groups.entries()]
    .filter(([, items]) => items.length > 1)
    .map(([key, items]) => ({ key, items }))
}

export function buildWebSearchUrl(rawUrl: string, title?: string): string {
  const parts = parseDomainParts(rawUrl)
  const query = parts?.domainStem || title?.trim() || rawUrl
  return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`
}

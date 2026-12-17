import { describe, expect, test } from 'bun:test'
import {
  buildWebSearchUrl,
  canonicalizeUrlForDuplicate,
  cleanTrackingParams,
  extractHtmlTitle,
  findDuplicateGroups,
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
})

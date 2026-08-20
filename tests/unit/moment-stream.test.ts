import { describe, expect, it } from 'vitest'
import { parseMomentPage } from '../../src/scripts/moment-stream'

describe('moment page parsing', () => {
  it('extracts only direct stream items and the next fallback URL', () => {
    const parsed = parseMomentPage(`
      <html><body>
        <aside data-moment-id="ignore-me"></aside>
        <div data-moment-page-items>
          <h2 data-month-key="2026-07">2026年7月</h2>
          <article data-moment-card data-moment-id="20260731-120000-aaaaaaaa"><p>第一条</p></article>
          <article data-moment-card data-moment-id="20260730-120000-bbbbbbbb"><p>第二条</p></article>
        </div>
        <a data-next-page href="/moments/page/3">下一页</a>
      </body></html>
    `)

    expect(parsed.nextHref).toBe('/moments/page/3')
    expect(parsed.itemHtml).toHaveLength(3)
    expect(parsed.itemHtml[0]).toContain('data-month-key="2026-07"')
    expect(parsed.itemHtml[1]).toContain('20260731-120000-aaaaaaaa')
    expect(parsed.itemHtml[2]).toContain('20260730-120000-bbbbbbbb')
    expect(parsed.itemHtml.join('')).not.toContain('ignore-me')
  })

  it('returns no next URL when the response ends the stream', () => {
    expect(parseMomentPage('<div data-moment-page-items></div>')).toEqual({ itemHtml: [] })
  })
})

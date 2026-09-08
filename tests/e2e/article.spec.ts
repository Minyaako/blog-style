import { expect, test } from '@playwright/test'

test('technical article renders metadata, toc, code, and math', async ({ page }) => {
  await page.goto('/posts/astro-content-architecture')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('内容架构')
  const toc = page.getByRole('navigation', { name: '文章目录' })
  await expect(toc).toBeVisible()
  await expect(toc).toHaveAttribute('data-toc', '')
  await expect(toc.locator('[data-toc-marker]')).toHaveAttribute('aria-hidden', 'true')
  await expect(toc.locator('[data-toc-link][aria-current="location"]')).toHaveCount(1)
  await expect(toc.locator('[data-toc-link]').first()).toHaveAttribute('href', /^#.+/)
  const panel = page.locator('[data-code-panel]').first()
  const pre = panel.locator('pre')
  await expect(panel).toBeVisible()
  await expect(panel.getByText('src/content/sample-post.ts', { exact: true })).toBeVisible()
  await expect(panel.getByText('TS', { exact: true })).toHaveCount(1)
  await expect(pre).toHaveAttribute('data-line-numbers', '')
  await expect(pre.locator('.line.highlighted')).toHaveCount(1)
  await expect(pre.locator('.line.diff.add')).toHaveCount(1)
  await expect(pre.locator('.line.diff.remove')).toHaveCount(1)
  await expect(pre).toHaveAttribute('data-language', /.+/)
  expect(await pre.evaluate((node) => node.scrollWidth >= node.clientWidth)).toBe(true)
  await expect(pre.locator('code')).toBeVisible()
  const copy = panel.locator('[data-copy-code]')
  await expect(copy).toHaveAccessibleName('复制代码')
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await copy.click()
  await expect(copy).toHaveAttribute('aria-label', '已复制')
  await expect.poll(() => page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, '\n'))).toBe([
    'interface SamplePost {',
    '  id: string',
    '  slug: string',
    '  featured?: boolean',
    '  featured: boolean',
    '}'
  ].join('\n'))
  await expect(page.locator('.katex').first()).toBeVisible()
  await expect(page.locator('[data-page-key]')).toHaveAttribute('data-page-key', 'sample-engineering-architecture')
  await expect(page.getByRole('link', { name: '#Astro' })).toHaveAttribute('href', '/tags/astro')
})

test('prose keeps blockquotes accented and updates Shiki colors without reloading', async ({ page }) => {
  await page.goto('/posts/embodied-ai-reading')
  const quote = page.locator('.prose blockquote')
  await expect(quote).toBeVisible()
  await expect(quote).toHaveCSS('border-left-width', '3px')
  await expect(quote).toHaveCSS('border-top-width', '0px')

  await page.goto('/posts/astro-content-architecture')
  const code = page.locator('.prose pre.astro-code').first()
  const token = code.locator('span').first()
  const [lightBackground, lightTokenColor] = await Promise.all([
    code.evaluate((node) => getComputedStyle(node).backgroundColor),
    token.evaluate((node) => getComputedStyle(node).color)
  ])

  await page.getByRole('button', { name: '切换主题' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const [darkBackground, darkTokenColor] = await Promise.all([
    code.evaluate((node) => getComputedStyle(node).backgroundColor),
    token.evaluate((node) => getComputedStyle(node).color)
  ])
  expect(darkBackground).not.toBe(lightBackground)
  expect(darkTokenColor).not.toBe(lightTokenColor)
})

test('prose code stays within the document at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/posts/astro-content-architecture')

  const pre = page.locator('.prose pre').first()
  expect(await page.evaluate(() => document.documentElement.scrollWidth === document.documentElement.clientWidth)).toBe(true)
  expect(await pre.evaluate((node) => node.scrollWidth >= node.clientWidth)).toBe(true)
})

test('sample articles use their mapped neutral SVG headers', async ({ page }) => {
  const articles = [
    ['/posts/embodied-ai-reading', '/images/posts/academic-cover.svg'],
    ['/posts/astro-content-architecture', '/images/posts/engineering-cover.svg'],
    ['/posts/july-field-notes', '/images/posts/life-cover.svg']
  ] as const

  for (const [path, cover] of articles) {
    await page.goto(path)
    await expect(page.locator('.cover img')).toHaveAttribute('src', cover)
  }
})

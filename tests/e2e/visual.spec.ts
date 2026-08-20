import { expect, test } from './fixtures'

const routes = {
  home: '/',
  archive: '/archives',
  article: '/posts/astro-content-architecture',
  game: '/posts/visual-novel-memory',
  search: '/search',
  about: '/about',
  moments: '/moments',
  momentDetail: '/moments/20260814-223601-a7c31e4f',
  rankings: '/rankings',
  notFound: '/404'
}

for (const theme of ['light', 'dark'] as const) {
  for (const [name, path] of Object.entries(routes)) {
    test(`@visual ${name} ${theme}`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('astro-blog-style-theme', value), theme)
      await page.goto(path)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(page).toHaveScreenshot(`${name}-${theme}.png`, {
        fullPage: true,
        animations: 'disabled',
        maxDiffPixelRatio: 0.005
      })
    })
  }
}

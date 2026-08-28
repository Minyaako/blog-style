import { expect, test } from './fixtures'

const routes = {
  home: '/',
  archive: '/archives',
  article: '/posts/astro-content-architecture',
  blockquote: '/posts/embodied-ai-reading',
  game: '/posts/visual-novel-memory',
  search: '/search',
  about: '/about',
  moments: '/moments',
  momentDetail: '/moments/20260814-223601-a7c31e4f',
  ranking: '/ranking',
  rankingDetail: '/ranking/visual-novels',
  notFound: '/404'
}

for (const theme of ['light', 'dark'] as const) {
  for (const [name, path] of Object.entries(routes)) {
    test(`@visual ${name} ${theme}`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('astro-blog-style-theme', value), theme)
      if (name === 'moments' || name === 'momentDetail') {
        await page.addInitScript(() => sessionStorage.setItem('minyako-warning:20260814-223601-a7c31e4f', 'accepted'))
      }
      await page.goto(path)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(page).toHaveScreenshot(`${name}-${theme}.png`, {
        // Chromium's stitched full-page capture composites sticky elements at
        // arbitrary seams on these long feeds. Viewport snapshots keep the
        // page chrome and first moment deterministic; behavior is covered E2E.
        fullPage: name !== 'moments' && name !== 'momentDetail',
        animations: 'disabled',
        maxDiffPixelRatio: 0.005
      })
    })
  }
}

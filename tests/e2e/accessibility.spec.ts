import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const path of ['/', '/archives', '/posts/astro-content-architecture', '/moments', '/moments/20260814-223601-a7c31e4f', '/ranking', '/ranking/visual-novels', '/about', '/404']) {
  test(`has no serious accessibility violations: ${path}`, async ({ page }) => {
    await page.goto(path)
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations.filter((item) => ['serious', 'critical'].includes(item.impact ?? ''))).toEqual([])
  })
}

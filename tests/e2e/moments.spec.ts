import { expect, test } from '@playwright/test'

test('moments stream renders titled and untitled entries without a phantom heading', async ({ page }) => {
  await page.goto('/moments')

  await expect(page.getByRole('heading', { level: 1, name: '动态' })).toBeVisible()
  const cards = page.locator('[data-moment-card]')
  await expect(cards).toHaveCount(2)
  await expect(cards.first().getByRole('heading')).toHaveText('雨夜里的旧街区')
  await expect(cards.last().getByRole('heading')).toHaveCount(0)

  await expect(cards.first().locator('.moment-meta + .moment-title + .moment-body')).toHaveCount(1)
  await expect(cards.last().locator('.moment-meta + .moment-body')).toHaveCount(1)
  await expect(cards.first().getByRole('link', { name: '永久链接' })).toHaveAttribute('href', '/moments/20260814-223601-a7c31e4f')
  await expect(cards.first().getByRole('link', { name: '评论' })).toHaveAttribute('href', '/moments/20260814-223601-a7c31e4f/#comments')
})

test('moment galleries expose ordered no-JavaScript content and enhancement hooks', async ({ page }) => {
  await page.goto('/moments')

  const gallery = page.locator('[data-moment-gallery]').first()
  await expect(gallery.locator('[data-gallery-stage]')).toHaveCount(1)
  await expect(gallery.locator('[data-gallery-thumb]')).toHaveCount(2)
  await expect(gallery.locator('[data-gallery-grid]')).toHaveCount(1)
  await expect(gallery.locator('[data-gallery-view]')).toHaveCount(2)
  await expect(gallery.locator('dialog[data-gallery-lightbox]')).toHaveCount(1)
  const gridImages = gallery.locator('[data-gallery-grid] img')
  await expect(gridImages).toHaveCount(2)
  await expect(gridImages.nth(0)).toHaveAttribute('alt', '雨幕中的旧街路灯')
  await expect(gridImages.nth(1)).toHaveAttribute('alt', '湿润路面上的招牌倒影')
  await expect(gallery.locator('[data-gallery-stage] img')).toHaveAttribute('width', '1200')
  await expect(gallery.locator('[data-gallery-stage] img')).toHaveAttribute('height', '800')
})

test('moment detail reuses the static card and reserves a comments target', async ({ page }) => {
  await page.goto('/moments/20260814-223601-a7c31e4f')

  await expect(page.getByRole('heading', { level: 1, name: '动态详情' })).toBeVisible()
  await expect(page.locator('[data-moment-card]')).toHaveCount(1)
  await expect(page.locator('[data-moment-gallery]')).toHaveCount(1)
  await expect(page.locator('#comments[data-comment-slot]')).toBeVisible()
})

import { expect, test } from '@playwright/test'

test('rankings presents two clearly labeled demo lists', async ({ page }) => {
  await page.goto('/rankings')

  await expect(page.getByRole('heading', { level: 1, name: '榜单' })).toBeVisible()
  await expect(page.getByText('小功能 / 实验性', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: '视觉小说榜' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '近期餐馆榜' })).toBeVisible()

  const lists = page.locator('[data-ranking-list]')
  await expect(lists).toHaveCount(2)
  await expect(lists.nth(0).locator('[data-ranking-item]')).toHaveCount(3)
  await expect(lists.nth(1).locator('[data-ranking-item]')).toHaveCount(3)
  await expect(lists.nth(0).locator('[data-ranking-item]').first()).toHaveAttribute('data-rank', '1')
  await expect(page.getByText('以下内容均为虚构示例，不代表真实评价。', { exact: true })).toBeVisible()
})

test('ranking notes use native disclosure semantics', async ({ page }) => {
  await page.goto('/rankings')

  const firstItem = page.locator('[data-ranking-item]').first()
  const disclosure = firstItem.locator('details')
  await expect(disclosure).not.toHaveAttribute('open', '')
  await disclosure.locator('summary').click()
  await expect(disclosure).toHaveAttribute('open', '')
  await expect(disclosure.locator('.ranking-note')).toBeVisible()
})


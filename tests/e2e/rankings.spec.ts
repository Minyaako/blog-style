import { expect, test } from '@playwright/test'

test('ranking entry links to configurable ranking ids', async ({ page }) => {
  await page.goto('/ranking')

  await expect(page.getByRole('heading', { level: 1, name: '榜单' })).toBeVisible()
  await expect(page.getByText('小功能 / 实验性', { exact: true })).toBeVisible()
  await expect(page.locator('[data-ranking-entry]')).toHaveCount(2)
  await expect(page.getByRole('link', { name: /视觉小说榜/ })).toHaveAttribute('href', '/ranking/visual-novels')
  await expect(page.getByRole('link', { name: /近期餐馆榜/ })).toHaveAttribute('href', '/ranking/restaurants')
})

test('ranking detail renders only the list selected by its id', async ({ page }) => {
  await page.goto('/ranking/visual-novels')

  await expect(page.getByRole('heading', { level: 1, name: '视觉小说榜' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '近期餐馆榜' })).toHaveCount(0)
  await expect(page.getByText('以下内容均为虚构示例，不代表真实评价。', { exact: true })).toBeVisible()

  const lists = page.locator('[data-ranking-list]')
  await expect(lists).toHaveCount(1)
  await expect(lists.locator('[data-ranking-item]')).toHaveCount(3)
  await expect(lists.locator('[data-ranking-item]').first()).toHaveAttribute('data-rank', '1')
  await expect(page.locator('[data-ranking-item] .item-name')).toContainText(['示例作品 A', '示例作品 B', '示例作品 C'])
})

test('ranking notes use native disclosure semantics', async ({ page }) => {
  await page.goto('/ranking/restaurants')

  const firstItem = page.locator('[data-ranking-item]').first()
  const disclosure = firstItem.locator('details')
  await expect(disclosure).not.toHaveAttribute('open', '')
  await disclosure.locator('summary').click()
  await expect(disclosure).toHaveAttribute('open', '')
  await expect(disclosure.locator('.ranking-note')).toBeVisible()
})

test('unknown ranking ids are not generated', async ({ page }) => {
  const response = await page.goto('/ranking/not-a-ranking')
  expect(response?.status()).toBe(404)
})

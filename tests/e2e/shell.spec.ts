import { expect, test } from '@playwright/test'

test('renders accessible navigation and persists theme', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(page.getByRole('navigation', { name: '主导航' })).toBeVisible()
  await expect(page.getByRole('link', { name: '查看全部', exact: true })).toHaveText('查看全部 →')
  await expect(page.getByRole('link', { name: '查看全部归档', exact: true })).toHaveText('查看全部归档 →')
  await page.getByRole('button', { name: '切换主题' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', /light|dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', /light|dark/)
})

test('small features menu supports pointer activation and navigation', async ({ page }) => {
  await page.goto('/')

  const menu = page.locator('[data-small-features]')
  const trigger = menu.getByRole('button', { name: '小功能' })
  await trigger.click()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await menu.getByRole('link', { name: '榜单' }).click()
  await expect(page).toHaveURL(/\/rankings$/)
})

test('small features menu opens from the keyboard and Escape restores focus', async ({ page }) => {
  await page.goto('/')

  const menu = page.locator('[data-small-features]')
  const trigger = menu.getByRole('button', { name: '小功能' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(menu.getByRole('link', { name: '榜单' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(trigger).toBeFocused()
})

test('small features remains a usable disclosure at the mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 })
  await page.goto('/')

  const menu = page.locator('[data-small-features]')
  const trigger = menu.getByRole('button', { name: '小功能' })
  await expect(trigger).toBeVisible()
  await trigger.click()
  await expect(menu.getByRole('link', { name: '榜单' })).toBeVisible()

  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }))
  expect(dimensions.scrollWidth).toBe(dimensions.clientWidth)
})

import { expect, test } from '@playwright/test'

test('moments stream renders titled and untitled entries without a phantom heading', async ({ page }) => {
  await page.goto('/moments')

  await expect(page.getByRole('heading', { level: 1, name: '动态' })).toBeVisible()
  const cards = page.locator('[data-moment-card]')
  await expect(cards).toHaveCount(2)
  await expect(cards.first().getByRole('heading')).toHaveText('雨夜里的旧街区')
  await expect(cards.last().getByRole('heading')).toHaveCount(0)

  const momentRadius = await page.locator('[data-moment-card]').first()
    .evaluate((node) => getComputedStyle(node).borderRadius)
  expect(Number.parseFloat(momentRadius)).toBeGreaterThan(0)

  await expect(cards.first().locator('.moment-meta + .moment-title + [data-moment-warning] + [data-moment-protected-content] .moment-body')).toHaveCount(1)
  await expect(cards.last().locator('.moment-meta + [data-moment-protected-content] .moment-body')).toHaveCount(1)
  await expect(cards.first().getByRole('link', { name: '永久链接' })).toHaveAttribute('href', '/moments/20260814-223601-a7c31e4f')
  await expect(cards.first().getByRole('link', { name: '评论' })).toHaveAttribute('href', '/moments/20260814-223601-a7c31e4f/#comments')
})

test('moment galleries expose ordered no-JavaScript content and enhancement hooks', async ({ page }) => {
  await page.goto('/moments')

  await page.locator('[data-moment-card]').first().getByRole('button', { name: '显示这条动态' }).click()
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

test('gallery supports selection, view switching, lightbox focus return, and wheel boundaries', async ({ page }) => {
  await page.goto('/moments')

  await page.locator('[data-moment-card]').first().getByRole('button', { name: '显示这条动态' }).click()
  const gallery = page.locator('[data-moment-gallery]').first()
  const stage = gallery.locator('[data-gallery-stage]')
  const thumbs = gallery.locator('[data-gallery-thumb]')
  await thumbs.nth(1).click()
  await expect(stage.locator('img')).toHaveAttribute('alt', '湿润路面上的招牌倒影')
  await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true')

  await expect(gallery).not.toHaveAttribute('tabindex')
  await stage.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(stage.locator('img')).toHaveAttribute('alt', '雨幕中的旧街路灯')

  await gallery.dispatchEvent('pointerdown', { pointerId: 1, clientX: 220, clientY: 100 })
  await gallery.dispatchEvent('pointerup', { pointerId: 1, clientX: 120, clientY: 100 })
  await expect(stage.locator('img')).toHaveAttribute('alt', '湿润路面上的招牌倒影')
  await stage.focus()
  await page.keyboard.press('ArrowLeft')

  const consumedForward = await gallery.evaluate((element) => !element.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, cancelable: true })))
  expect(consumedForward).toBe(true)
  await expect(stage.locator('img')).toHaveAttribute('alt', '湿润路面上的招牌倒影')
  const consumedAtEnd = await gallery.evaluate((element) => !element.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, cancelable: true })))
  expect(consumedAtEnd).toBe(false)

  await gallery.getByRole('button', { name: '网格' }).click()
  await expect(gallery.locator('[data-gallery-grid]')).toBeVisible()
  await expect(stage).toBeHidden()
  await gallery.getByRole('button', { name: '单张' }).click()
  await gallery.locator('[data-gallery-grid] img').nth(1).evaluate((image) => {
    image.setAttribute('width', '900')
    image.setAttribute('height', '1200')
  })
  await thumbs.nth(1).click()
  await stage.click()
  const lightbox = gallery.locator('dialog[data-gallery-lightbox]')
  await expect(lightbox).toBeVisible()
  await expect(lightbox.locator('img')).toHaveAttribute('width', '900')
  await expect(lightbox.locator('img')).toHaveAttribute('height', '1200')
  await page.keyboard.press('Escape')
  await expect(stage).toBeFocused()
})

test('content warning remains readable without JavaScript and exposes no dead action', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('/moments')
  const protectedCard = page.locator('[data-moment-card]').first()
  await expect(protectedCard.locator('[data-moment-warning]')).toBeVisible()
  await expect(protectedCard.locator('[data-moment-protected-content]')).toBeVisible()
  await expect(protectedCard.getByRole('button', { name: '显示这条动态' })).toBeHidden()
  await context.close()
})

test('gallery motion becomes effectively instant for reduced-motion users', async ({ page }) => {
  await page.goto('/moments')
  await page.locator('[data-moment-card]').first().getByRole('button', { name: '显示这条动态' }).click()
  const image = page.locator('[data-gallery-stage] img').first()
  const standardDuration = await image.evaluate((element) => getComputedStyle(element).transitionDuration)
  expect(standardDuration).not.toBe('0s')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const reducedDuration = await image.evaluate((element) => getComputedStyle(element).transitionDuration)
  expect(Number.parseFloat(reducedDuration)).toBeLessThanOrEqual(0.001)
})

test('content warning reveals only the accepted moment', async ({ page }) => {
  await page.goto('/moments')

  const cards = page.locator('[data-moment-card]')
  const protectedCard = cards.first()
  const protectedContent = protectedCard.locator('[data-moment-protected-content]')
  await expect(protectedCard.locator('[data-moment-protected-content]')).toBeHidden()
  await expect(cards.nth(1).locator('[data-moment-protected-content]')).toBeVisible()
  const scrollBeforeAccept = await page.evaluate(() => window.scrollY)
  await protectedCard.getByRole('button', { name: '显示这条动态' }).click()
  await expect(protectedContent).toBeVisible()
  await expect(protectedContent).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeAccept)
  await expect(cards.nth(1).locator('[data-moment-protected-content]')).toBeVisible()
})

test('stream appends the intercepted next page once and records restorable history', async ({ page }) => {
  await page.route('**/moments', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace('</main>', '<a data-next-page href="/moments/page/2">加载下一页</a></main>')
    await route.fulfill({ response, body })
  })
  await page.route('**/moments/page/2', (route) => {
    return route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<div data-moment-page-items><h2 data-month-key="2026-07">2026年7月</h2><article data-moment-card data-moment-id="20260731-120000-aaaaaaaa"><p>从下一页追加的动态</p></article></div>'
    })
  })
  await page.goto('/moments')

  const appended = page.locator('[data-moment-id="20260731-120000-aaaaaaaa"]')
  await expect(appended).toHaveCount(1)
  await expect(page.getByText('已加载全部动态')).toBeVisible()
  expect(await page.evaluate(() => history.state?.momentStream?.pages)).toEqual(['/moments/page/2'])

  await page.locator('a[href="/moments/20260813-191500-4c8d029a"]').click()
  await page.goBack()
  await expect(page.locator('[data-moment-id="20260731-120000-aaaaaaaa"]')).toHaveCount(1)
})

test('persisted pageshow restores scroll without reconstructing the stream', async ({ page }) => {
  let pageTwoRequests = 0
  await page.route('**/moments', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace('</main>', '<a data-next-page href="/moments/page/2">加载下一页</a><div style="height:1200px"></div></main>')
    await route.fulfill({ response, body })
  })
  await page.route('**/moments/page/2', (route) => {
    pageTwoRequests += 1
    return route.fulfill({
      contentType: 'text/html',
      body: '<div data-moment-page-items><article data-moment-card data-moment-id="persisted-moment"><p>已持久化的动态</p></article></div>'
    })
  })
  await page.goto('/moments')
  await expect(page.locator('[data-moment-id="persisted-moment"]')).toHaveCount(1)

  await page.evaluate(() => {
    document.documentElement.scrollTop = 0
    history.replaceState({ ...history.state, momentStream: { ...history.state.momentStream, scrollY: 240 } }, '')
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  })

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(240)
  expect(pageTwoRequests).toBe(1)
})

test('stream reconstructs saved pages before restoring the captured scroll position', async ({ page }) => {
  let pageTwoRequests = 0
  await page.route('**/moments', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(
      '</main>',
      '<div style="height:3000px"></div><a data-next-page href="/moments/page/2">加载下一页</a></main>'
    )
    await route.fulfill({ response, body })
  })
  await page.route('**/moments/page/2', (route) => {
    pageTwoRequests += 1
    return route.fulfill({
      contentType: 'text/html',
      body: '<div data-moment-page-items><article data-moment-card data-moment-id="20260731-120000-bbbbbbbb"><div style="height:600px">恢复的动态</div></article></div>'
    })
  })
  await page.goto('/moments')
  await page.evaluate(() => history.replaceState({ momentStream: { pages: ['/moments/page/2'], scrollY: 240 } }, ''))
  await page.reload()

  await expect(page.getByText('恢复的动态')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(240)
  expect(pageTwoRequests).toBe(1)
})

test('an appended protected moment receives isolated warning behavior', async ({ page }) => {
  await page.route('**/moments', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace('</main>', '<a data-next-page href="/moments/page/2">加载下一页</a></main>')
    await route.fulfill({ response, body })
  })
  await page.route('**/moments/page/2', (route) => route.fulfill({
    status: 200,
    contentType: 'text/html',
    body: `<div data-moment-page-items><article data-moment-card data-moment-id="20260731-120000-cccccccc">
      <div data-moment-warning><button data-warning-accept>显示这条动态</button></div>
      <div data-moment-protected-content><p>追加后的受保护内容</p></div>
    </article></div>`
  }))
  await page.goto('/moments')
  const appended = page.locator('[data-moment-id="20260731-120000-cccccccc"]')
  await expect(appended.locator('[data-moment-protected-content]')).toBeHidden()
  await appended.getByRole('button', { name: '显示这条动态' }).click()
  await expect(appended.getByText('追加后的受保护内容')).toBeVisible()
  await expect(page.locator('[data-moment-card]').first().locator('[data-moment-protected-content]')).toBeHidden()
})

test('stream leaves a visible manual retry when loading fails', async ({ page }) => {
  await page.route('**/moments', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace('</main>', '<a data-next-page href="/moments/page/2">加载下一页</a></main>')
    await route.fulfill({ response, body })
  })
  await page.route('**/moments/page/2', (route) => route.fulfill({ status: 503, body: 'unavailable' }))
  await page.goto('/moments')
  const retry = page.locator('[data-next-page]')
  await retry.scrollIntoViewIfNeeded()
  await expect(page.getByText('自动加载失败，请使用下方链接继续。')).toBeVisible()
  await expect(retry).toBeVisible()
})

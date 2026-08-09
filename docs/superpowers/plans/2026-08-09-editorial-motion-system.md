# Editorial Motion System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 Astro 静态博客加入克制的原生跨文档页面转场、A2 内容进入和经确认的局部微动效，同时保持无障碍、渐进增强和双仓 style-first 工作流。

**Architecture:** 保持现有多页静态输出，通过 CSS `@view-transition` 为支持的浏览器提供同源 MPA 转场，并用一个无依赖的 `initRevealMotion(root)` 初始化器处理首页、归档和文章头部的首次揭示。目录定位和归档筛选继续由各自组件管理，只共享动效 token 与降级规则；不引入 `ClientRouter` 或第三方动画库。

**Tech Stack:** Astro 7、TypeScript 6、CSS View Transitions、IntersectionObserver、Vitest 4、Playwright 1.61、pnpm 11。

## Global Constraints

- 所有实现先在 `D:/seRver/apps/blog-style` 的隔离 worktree 中完成，再同步至 `D:/seRver/apps/blog`。
- Astro 继续使用 `output: 'static'`；不得加入 `ClientRouter`、动画库、新字体或新图标包。
- 页面转场 `320ms`，内容进入 `260ms`，模块错峰 `55ms`，主缓动 `cubic-bezier(0.2, 0.8, 0.2, 1)`。
- 动画只使用 `opacity` 和 `transform`；目录滑块的位置只在章节变化或窗口尺寸变化时更新。
- JavaScript、IntersectionObserver 或 View Transition 不可用时，内容必须可见且交互立即完成。
- `prefers-reduced-motion: reduce` 下所有新增动画均为瞬时状态。
- 正文段落、代码块、公式和文章图片不加入逐项滚动动画。
- A2 之前先加入四枚原创墨线 SVG；实用入口继续使用现有 Astro Icon/Lucide，不生成或加入位图资产。
- Playwright 像素基线继续在禁用动画的稳定状态运行。

## File Structure

- Create `src/styles/motion.css`: 页面转场、揭示状态、目录/筛选/图标共享动效和 reduced-motion 降级。
- Create `src/scripts/motion.ts`: 暴露 `initRevealMotion(root?: ParentNode): void`，负责幂等初始化滚动揭示。
- Create `src/components/DomainIcon.astro`: 以内联 `currentColor` SVG 封装四枚原创领域图标。
- Create `tests/unit/icon-system.test.ts`: 验证领域图标接口、几何约束和 Lucide allowlist。
- Create `tests/unit/motion-source.test.ts`: 验证共享 token、MPA opt-in、渐进增强选择器和无动画降级存在。
- Create `tests/e2e/motion.spec.ts`: 验证揭示、筛选、目录、主题图标和 reduced-motion 行为。
- Modify `src/styles/tokens.css`: 增加统一动效 token。
- Modify `src/styles/global.css`: 引入 `motion.css`，保留现有全局 reduced-motion 兜底。
- Modify `src/layouts/BaseLayout.astro`: 调用 `initRevealMotion()`，不接入客户端路由。
- Modify `src/layouts/ArticleLayout.astro`: 标记文章头部揭示区域。
- Modify `src/components/ProfileStrip.astro`: 标记首页简介模块。
- Modify `src/components/DomainGrid.astro`: 渲染领域图标、标记首页领域模块并包装可位移箭头。
- Modify `src/components/LatestPosts.astro`: 渲染区块标题图标、标记最新文章模块并包装可位移箭头。
- Modify `src/components/PostCard.astro`: 接受可选 `reveal` 和 `motionOrder` 属性。
- Modify `src/components/ArchiveGroup.astro`: 为归档卡片传入一次性揭示配置。
- Modify `src/pages/archives/index.astro`: 用渐进增强的 View Transition 包装筛选更新，并补充标签状态反馈。
- Modify `src/components/TableOfContents.astro`: 增加章节观察、`aria-current` 和定位滑块。
- Modify `src/components/ThemeToggle.astro`: 将亮暗图标改为可交叉缩放的状态元素。
- Modify `src/pages/tags/index.astro`: 为标签索引标题加入现有 Lucide 细线图标。
- Modify `astro.config.mjs`: 在现有 Lucide allowlist 中加入 `book-open`, `shapes`, `tags`；继续复用已有 `archive`。
- Update `tests/e2e/visual.spec.ts-snapshots/{win32,linux}/...`: 仅在人工确认静态差异后更新受影响基线。

---

### Task 1: Custom Ink-line Icon Foundation

**Files:**
- Create: `src/components/DomainIcon.astro`
- Create: `tests/unit/icon-system.test.ts`
- Modify: `src/components/DomainGrid.astro`
- Modify: `src/components/LatestPosts.astro`
- Modify: `src/pages/archives/index.astro`
- Modify: `src/pages/tags/index.astro`
- Modify: `astro.config.mjs`
- Modify: `tests/e2e/home.spec.ts`
- Modify: `tests/e2e/listings.spec.ts`

**Interfaces:**
- Produces `DomainIcon.astro` props `{ domain: DomainKey; size?: number }`.
- Produces decorative inline SVGs with `data-domain-icon="academic|engineering|life|games"`, `aria-hidden="true"`, `focusable="false"`, `viewBox="0 0 64 64"`, and `currentColor`.
- Utility heading icons continue through `AppIcon.astro` and the existing Astro Icon integration.

- [ ] **Step 1: Write the failing icon-system unit test**

```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../..', import.meta.url))
const read = (path: string) => readFileSync(`${root}/${path}`, 'utf8')

describe('icon system', () => {
  it('defines all four currentColor domain icons in one component', () => {
    const source = read('src/components/DomainIcon.astro')
    for (const domain of ['academic', 'engineering', 'life', 'games']) {
      expect(source).toContain(`domain === '${domain}'`)
    }
    expect(source).toContain('viewBox="0 0 64 64"')
    expect(source).toContain('stroke="currentColor"')
    expect(source).toContain('stroke-width="1.75"')
    expect(source).toContain('aria-hidden="true"')
  })

  it('uses the existing icon integration for utility headings', () => {
    const config = read('astro.config.mjs')
    for (const name of ['archive', 'book-open', 'shapes', 'tags']) {
      expect(config).toContain(`'${name}'`)
    }
    expect(read('src/components/DomainGrid.astro')).toContain('lucide:shapes')
    expect(read('src/components/LatestPosts.astro')).toContain('lucide:book-open')
    expect(read('src/pages/archives/index.astro')).toContain('lucide:archive')
    expect(read('src/pages/tags/index.astro')).toContain('lucide:tags')
  })
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `pnpm exec vitest run tests/unit/icon-system.test.ts`

Expected: FAIL because `DomainIcon.astro` and the new allowlist entries do not exist.

- [ ] **Step 3: Implement the four-domain component**

```astro
---
import type { DomainKey } from '../config/taxonomy'

interface Props {
  domain: DomainKey
  size?: number
}

const { domain, size = 48 } = Astro.props
---

<svg
  class="domain-icon"
  data-domain-icon={domain}
  viewBox="0 0 64 64"
  width={size}
  height={size}
  fill="none"
  stroke="currentColor"
  stroke-width="1.75"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  focusable="false"
>
  {domain === 'academic' && (
    <>
      <circle cx="32" cy="32" r="6" />
      <ellipse cx="32" cy="32" rx="25" ry="11" />
      <ellipse cx="32" cy="32" rx="11" ry="25" transform="rotate(35 32 32)" />
      <circle class="domain-icon__accent" cx="53" cy="31" r="2.5" fill="currentColor" stroke="none" />
    </>
  )}
  {domain === 'engineering' && (
    <>
      <path d="M22 15 9 32l13 17M42 15l13 17-13 17M37 9 27 55" />
      <circle class="domain-icon__accent" cx="14" cy="32" r="2.5" fill="currentColor" stroke="none" />
    </>
  )}
  {domain === 'life' && (
    <>
      <path d="M17 39c0-14 9-25 29-27 1 20-8 34-25 35M17 52c5-16 14-25 29-36" />
      <circle class="domain-icon__accent" cx="14" cy="51" r="2.5" fill="currentColor" stroke="none" />
    </>
  )}
  {domain === 'games' && (
    <>
      <path d="M11 15h42v29H31L20 54V44h-9zM21 28h10M26 23v10M41 25h.1M46 32h.1" />
      <circle class="domain-icon__accent" cx="49" cy="18" r="2.5" fill="currentColor" stroke="none" />
    </>
  )}
</svg>
```

- [ ] **Step 4: Place the domain icons without changing card semantics**

Import `DomainIcon` into `DomainGrid.astro`, then add a stable top row inside each link:

```astro
<span class="domain-card-head">
  <span class="index">0{index + 1}</span>
  <DomainIcon domain={key} />
</span>
```

Add scoped CSS:

```css
.domain-card-head { display: flex; align-items: flex-start; justify-content: space-between; }
.domain-card :global(.domain-icon) {
  width: clamp(2.75rem, 5vw, 3.25rem);
  height: auto;
  color: var(--domain-color);
  transition: transform var(--duration-micro) var(--ease-standard);
}
.domain-card:hover :global(.domain-icon),
.domain-card:focus-visible :global(.domain-icon) { transform: translateY(-2px); }
.domain-card :global(.domain-icon__accent) {
  transition: transform var(--duration-micro) var(--ease-standard);
}
.domain-card:hover :global(.domain-icon__accent),
.domain-card:focus-visible :global(.domain-icon__accent) { transform: translate(1px, -1px); }
```

Add the reduced-motion override to set both transforms to `none`.

- [ ] **Step 5: Add utility heading icons through AppIcon**

Add `import AppIcon from './AppIcon.astro'` to `DomainGrid.astro` and `LatestPosts.astro`. Add `import AppIcon from '../../components/AppIcon.astro'` to both page files. Use decorative `AppIcon` instances adjacent to the existing English eyebrow or `h1`, without changing heading text or level:

```astro
<span class="section-kicker"><AppIcon name="lucide:shapes" /><span>Explore</span></span>
<span class="section-kicker"><AppIcon name="lucide:book-open" /><span>Latest long reads</span></span>
<p class="page-kicker"><span data-page-heading-icon><AppIcon name="lucide:archive" /></span><span>Archive</span></p>
<p class="page-kicker"><span data-page-heading-icon><AppIcon name="lucide:tags" /></span><span>Tags</span></p>
```

Use `display: inline-flex`, `align-items: center`, and `gap: var(--space-2)`; all utility icons remain decorative because `AppIcon` receives no label.

- [ ] **Step 6: Expand only the existing Lucide allowlist**

```ts
lucide: ['archive', 'book-open', 'chevron-down', 'external-link', 'house', 'moon', 'rss', 'search', 'shapes', 'sun', 'tags']
```

- [ ] **Step 7: Add browser assertions**

```ts
test('homepage renders one decorative vector icon per domain', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-domain-icon]')).toHaveCount(4)
  for (const domain of ['academic', 'engineering', 'life', 'games']) {
    await expect(page.locator(`[data-domain-icon="${domain}"]`)).toHaveAttribute('aria-hidden', 'true')
  }
})
```

Extend the listings test to assert the archive and tag headings retain exactly one `h1` while their decorative Lucide SVGs are `aria-hidden="true"`.

```ts
test('archive and tag pages keep decorative utility icons out of the heading outline', async ({ page }) => {
  for (const path of ['/archives', '/tags']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.locator('[data-page-heading-icon] svg')).toHaveAttribute('aria-hidden', 'true')
  }
})
```

- [ ] **Step 8: Run icon, homepage, listing and accessibility checks**

Run:

```powershell
pnpm exec vitest run tests/unit/icon-system.test.ts
pnpm exec playwright test tests/e2e/home.spec.ts tests/e2e/listings.spec.ts tests/e2e/accessibility.spec.ts --project=desktop
```

Expected: all selected tests PASS, each page retains one semantic `h1`, and Axe reports no serious or critical violation.

- [ ] **Step 9: Commit the icon foundation before motion work**

```powershell
git add src/components/DomainIcon.astro src/components/DomainGrid.astro src/components/LatestPosts.astro src/pages/archives/index.astro src/pages/tags/index.astro astro.config.mjs tests/unit/icon-system.test.ts tests/e2e/home.spec.ts tests/e2e/listings.spec.ts
git commit -m "feat: add custom ink-line icon language"
```

---

### Task 2: Motion Tokens and Native MPA Transition

**Files:**
- Create: `src/styles/motion.css`
- Create: `tests/unit/motion-source.test.ts`
- Modify: `src/styles/tokens.css`
- Modify: `src/styles/global.css`

**Interfaces:**
- Produces CSS variables `--duration-micro`, `--duration-enter`, `--duration-page`, `--stagger-step`, `--ease-standard`.
- Produces global selectors for `.page-main`, `[data-motion-reveal]`, `[data-motion-state]`, `.motion-arrow`, and reduced-motion.
- Later tasks consume `data-motion-reveal`, `data-motion-state`, and `--motion-order`.

- [ ] **Step 1: Write the failing source-contract test**

```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../..', import.meta.url))
const read = (path: string) => readFileSync(`${root}/${path}`, 'utf8')

describe('motion foundation', () => {
  it('defines shared timing tokens', () => {
    const tokens = read('src/styles/tokens.css')
    expect(tokens).toContain('--duration-micro: 200ms')
    expect(tokens).toContain('--duration-enter: 260ms')
    expect(tokens).toContain('--duration-page: 320ms')
    expect(tokens).toContain('--stagger-step: 55ms')
    expect(tokens).toContain('--ease-standard: cubic-bezier(0.2, 0.8, 0.2, 1)')
  })

  it('opts into native MPA transitions with a reduced-motion fallback', () => {
    const motion = read('src/styles/motion.css')
    expect(motion).toContain('@view-transition')
    expect(motion).toContain('navigation: auto')
    expect(motion).toContain('::view-transition-old(page-content)')
    expect(motion).toContain('::view-transition-new(page-content)')
    expect(motion).toContain('@media (prefers-reduced-motion: reduce)')
  })

  it('loads the motion layer from global CSS', () => {
    expect(read('src/styles/global.css')).toContain("@import './motion.css' layer(components)")
  })
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `pnpm exec vitest run tests/unit/motion-source.test.ts`

Expected: FAIL because `src/styles/motion.css` and the new token names do not exist.

- [ ] **Step 3: Add the shared tokens**

Add inside the light-theme `:root` token block while retaining `--duration-fast` and `--duration` for existing components:

```css
--duration-micro: 200ms;
--duration-enter: 260ms;
--duration-page: 320ms;
--stagger-step: 55ms;
--ease-standard: cubic-bezier(0.2, 0.8, 0.2, 1);
```

- [ ] **Step 4: Create the motion stylesheet**

```css
@view-transition {
  navigation: auto;
}

.page-main {
  view-transition-name: page-content;
}

::view-transition-old(root),
::view-transition-new(root) {
  animation: none;
}

::view-transition-old(page-content) {
  animation: motion-page-out var(--duration-page) var(--ease-standard) both;
}

::view-transition-new(page-content) {
  animation: motion-page-in var(--duration-page) var(--ease-standard) both;
}

@keyframes motion-page-out {
  to { opacity: 0; transform: translateY(-4px); }
}

@keyframes motion-page-in {
  from { opacity: 0; transform: translateY(10px); }
}

[data-motion-reveal][data-motion-state='pending'] {
  opacity: 0;
  transform: translateY(14px);
}

[data-motion-reveal][data-motion-state='visible'] {
  animation: motion-content-in var(--duration-enter) var(--ease-standard) both;
  animation-delay: calc(var(--motion-order, 0) * var(--stagger-step));
}

@keyframes motion-content-in {
  from { opacity: 0; transform: translateY(14px); }
}

.motion-arrow {
  display: inline-block;
  transition: transform var(--duration-micro) var(--ease-standard);
}

a:hover .motion-arrow,
a:focus-visible .motion-arrow {
  transform: translateX(4px);
}

@media (prefers-reduced-motion: reduce) {
  ::view-transition-old(page-content),
  ::view-transition-new(page-content),
  [data-motion-reveal][data-motion-state='visible'] {
    animation-duration: 0.001ms;
    animation-delay: 0ms;
  }

  [data-motion-reveal][data-motion-state='pending'] {
    opacity: 1;
    transform: none;
  }
}
```

- [ ] **Step 5: Import the stylesheet**

Add after the prose import in `src/styles/global.css`:

```css
@import './motion.css' layer(components);
```

- [ ] **Step 6: Run the focused and full unit tests**

Run: `pnpm exec vitest run tests/unit/motion-source.test.ts && pnpm test:unit`

Expected: the focused file and all existing unit tests PASS.

- [ ] **Step 7: Commit the foundation**

```powershell
git add src/styles/tokens.css src/styles/global.css src/styles/motion.css tests/unit/motion-source.test.ts
git commit -m "feat: add native editorial page transitions"
```

---

### Task 3: Progressive Reveal Initializer

**Files:**
- Create: `src/scripts/motion.ts`
- Modify: `src/layouts/BaseLayout.astro`
- Modify: `tests/unit/motion-source.test.ts`

**Interfaces:**
- Produces `initRevealMotion(root: ParentNode = document): void`.
- Consumes elements matching `[data-motion-reveal]`.
- Sets `data-motion-initialized="true"` exactly once and `data-motion-state="pending" | "visible"`.

- [ ] **Step 1: Extend the failing source-contract test**

```ts
it('initializes reveal motion progressively and idempotently', () => {
  const script = read('src/scripts/motion.ts')
  expect(script).toContain('export function initRevealMotion')
  expect(script).toContain("[data-motion-reveal]")
  expect(script).toContain("motionInitialized")
  expect(script).toContain("prefers-reduced-motion: reduce")
  expect(script).toContain("IntersectionObserver")
  expect(read('src/layouts/BaseLayout.astro')).toContain('initRevealMotion()')
})
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `pnpm exec vitest run tests/unit/motion-source.test.ts`

Expected: FAIL because `src/scripts/motion.ts` is missing.

- [ ] **Step 3: Implement the initializer**

```ts
const revealSelector = '[data-motion-reveal]'

const show = (element: HTMLElement) => {
  element.dataset.motionState = 'visible'
}

export function initRevealMotion(root: ParentNode = document): void {
  const elements = Array.from(root.querySelectorAll<HTMLElement>(revealSelector))
    .filter((element) => element.dataset.motionInitialized !== 'true')

  if (elements.length === 0) return

  elements.forEach((element) => {
    element.dataset.motionInitialized = 'true'
  })

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced || !('IntersectionObserver' in window)) {
    elements.forEach(show)
    return
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      const element = entry.target as HTMLElement
      show(element)
      observer.unobserve(element)
    })
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })

  elements.forEach((element) => {
    element.dataset.motionState = 'pending'
    observer.observe(element)
  })
}
```

- [ ] **Step 4: Initialize it from the shared layout**

Add before `</body>` in `BaseLayout.astro`:

```astro
<script>
  import { initRevealMotion } from '../scripts/motion'
  initRevealMotion()
</script>
```

- [ ] **Step 5: Run type and unit checks**

Run: `pnpm check && pnpm exec vitest run tests/unit/motion-source.test.ts`

Expected: zero Astro errors and the focused test PASS.

- [ ] **Step 6: Commit the initializer**

```powershell
git add src/scripts/motion.ts src/layouts/BaseLayout.astro tests/unit/motion-source.test.ts
git commit -m "feat: add progressive reveal initializer"
```

---

### Task 4: Homepage and Article A2 Entrances

**Files:**
- Modify: `src/components/ProfileStrip.astro`
- Modify: `src/components/DomainGrid.astro`
- Modify: `src/components/LatestPosts.astro`
- Modify: `src/layouts/ArticleLayout.astro`
- Create: `tests/e2e/motion.spec.ts`

**Interfaces:**
- Consumes `data-motion-reveal`, `data-motion-state`, and numeric CSS variable `--motion-order`.
- Produces homepage reveal order `0`, `1`, `2` and one article-header reveal unit.
- Produces `.motion-arrow` spans for existing textual arrows.

- [ ] **Step 1: Write failing browser tests for A2 scopes**

```ts
import { expect, test } from '@playwright/test'

test('homepage reveals the A2 modules once in order', async ({ page }) => {
  await page.goto('/')
  const modules = page.locator('[data-motion-reveal]')
  await expect(modules).toHaveCount(3)

  for (let index = 0; index < 3; index += 1) {
    const module = modules.nth(index)
    await module.scrollIntoViewIfNeeded()
    await expect(module).toHaveAttribute('data-motion-state', 'visible')
    await expect(module).toHaveCSS('--motion-order', String(index))
  }
})

test('article motion is limited to the header', async ({ page }) => {
  await page.goto('/posts/astro-content-architecture')
  const header = page.locator('.article-header[data-motion-reveal]')
  await expect(header).toHaveAttribute('data-motion-state', 'visible')
  await expect(page.locator('.prose[data-motion-reveal]')).toHaveCount(0)
})

test('reduced motion keeps A2 content visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('[data-motion-reveal][data-motion-state="visible"]')).toHaveCount(3)
})
```

- [ ] **Step 2: Run the new tests and verify RED**

Run: `pnpm exec playwright test tests/e2e/motion.spec.ts --project=desktop`

Expected: FAIL because no page modules carry `data-motion-reveal`.

- [ ] **Step 3: Mark the homepage modules**

Use the same declaration pattern on each component root:

```astro
<section
  class="profile-strip"
  aria-labelledby="profile-name"
  data-motion-reveal
  style="--motion-order: 0"
>
```

Use `--motion-order: 1` on `.domain-section` and `--motion-order: 2` on `.latest`. Wrap existing arrow characters without changing link copy:

```astro
<span class="motion-arrow" aria-hidden="true">→</span>
```

- [ ] **Step 4: Mark only the article header**

```astro
<header class="article-header" data-motion-reveal style="--motion-order: 0">
  <ArticleMeta data={data} minutes={minutes} />
  <h1>{data.title}</h1>
  <p class="dek">{data.description}</p>
</header>
```

Do not add reveal attributes to `.cover`, `.prose`, code, math, related posts, pagination, or comments.

- [ ] **Step 5: Run focused browser and accessibility checks**

Run: `pnpm exec playwright test tests/e2e/motion.spec.ts tests/e2e/home.spec.ts tests/e2e/article.spec.ts tests/e2e/accessibility.spec.ts --project=desktop`

Expected: all selected tests PASS with no serious or critical Axe violations.

- [ ] **Step 6: Commit A2 entrances**

```powershell
git add src/components/ProfileStrip.astro src/components/DomainGrid.astro src/components/LatestPosts.astro src/layouts/ArticleLayout.astro tests/e2e/motion.spec.ts
git commit -m "feat: orchestrate homepage and article entrances"
```

---

### Task 5: Archive Reveal and Filter Feedback

**Files:**
- Modify: `src/components/PostCard.astro`
- Modify: `src/components/ArchiveGroup.astro`
- Modify: `src/pages/archives/index.astro`
- Modify: `src/styles/motion.css`
- Modify: `tests/e2e/motion.spec.ts`
- Modify: `tests/e2e/listings.spec.ts`

**Interfaces:**
- `PostCard.astro` consumes optional props `reveal?: boolean` and `motionOrder?: number`.
- `ArchiveGroup.astro` passes `reveal={true}` and `motionOrder={index % 4}`.
- Archive filtering uses `runFilterUpdate(update: () => void): void` inside the page script.

- [ ] **Step 1: Add failing archive motion tests**

```ts
test('archive cards reveal once and expose stable motion order', async ({ page }) => {
  await page.goto('/archives')
  const card = page.locator('[data-post-card]').last()
  await card.scrollIntoViewIfNeeded()
  await expect(card).toHaveAttribute('data-motion-state', 'visible')
  await expect(card).toHaveAttribute('data-motion-initialized', 'true')
})

test('archive filter updates semantics and survives missing View Transition support', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'startViewTransition', { value: undefined, configurable: true })
  })
  await page.goto('/archives')
  const filter = page.getByRole('button', { name: '视觉小说' })
  await filter.click()
  await expect(filter).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-post-card]:not([hidden])')).toHaveCount(1)
  await expect(page.locator('[data-filter-status]')).toContainText('1')
})
```

- [ ] **Step 2: Run focused tests and verify RED**

Run: `pnpm exec playwright test tests/e2e/motion.spec.ts tests/e2e/listings.spec.ts --project=desktop`

Expected: the reveal test FAILS because archive cards lack motion attributes; existing stable-ID filtering remains green.

- [ ] **Step 3: Add optional reveal props to PostCard**

```astro
interface Props {
  post: PostCardData
  reveal?: boolean
  motionOrder?: number
}

const { post, reveal = false, motionOrder = 0 } = Astro.props
---
<article
  class="post-card"
  data-post-card
  data-domain={post.domain}
  data-tags={post.tags.map((tag) => tag.id).join(' ')}
  data-motion-reveal={reveal ? true : undefined}
  style={reveal ? `--motion-order: ${motionOrder}` : undefined}
>
```

- [ ] **Step 4: Enable reveal only from ArchiveGroup**

```astro
<div class="cards">
  {posts.map((post, index) => <PostCard post={post} reveal motionOrder={index % 4} />)}
</div>
```

- [ ] **Step 5: Wrap archive filtering in progressive View Transition**

Refactor the existing mutation into one synchronous callback, update semantic state inside that callback, and invoke it as follows:

```ts
const applyFilter = (button: HTMLButtonElement) => {
  const selected = button.dataset.tagId ?? ''
  let visible = 0

  filters?.querySelectorAll<HTMLButtonElement>('[data-tag-id]').forEach((item) => {
    item.setAttribute('aria-pressed', String(item === button))
  })
  cards.forEach((card) => {
    const matches = !selected || (card.dataset.tags ?? '').split(' ').includes(selected)
    card.hidden = !matches
    if (matches) visible += 1
  })
  groups.forEach((group) => {
    group.hidden = !group.querySelector('[data-post-card]:not([hidden])')
  })
  if (status) {
    status.textContent = selected ? `筛选结果：${visible} 篇文章` : `显示全部 ${visible} 篇文章`
  }
}

const runFilterUpdate = (update: () => void) => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !document.startViewTransition) {
    update()
    return
  }
  document.startViewTransition(update)
}

filters?.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-tag-id]')
  if (!button) return
  runFilterUpdate(() => applyFilter(button))
})
```

`applyFilter(button)` must contain the current stable-ID match, `aria-pressed`, card/group `hidden`, visible count, and live status updates without a timer.

- [ ] **Step 6: Add filter pill feedback without changing dimensions**

```css
.tag-filters button {
  position: relative;
  overflow: hidden;
  transition: border-color var(--duration-micro), color var(--duration-micro), background var(--duration-micro);
}

.tag-filters button[aria-pressed='true']::after {
  display: inline-block;
  width: .35rem;
  height: .35rem;
  margin-left: var(--space-2);
  border-radius: 50%;
  background: var(--accent);
  content: '';
}
```

Reserve dot space in both states using a transparent pseudo-element or equivalent fixed-width layout so button width does not change on selection.

- [ ] **Step 7: Run archive checks**

Run: `pnpm exec playwright test tests/e2e/motion.spec.ts tests/e2e/listings.spec.ts tests/e2e/accessibility.spec.ts --project=desktop`

Expected: reveal, fallback, stable tag filtering and accessibility tests PASS.

- [ ] **Step 8: Commit archive motion**

```powershell
git add src/components/PostCard.astro src/components/ArchiveGroup.astro src/pages/archives/index.astro src/styles/motion.css tests/e2e/motion.spec.ts tests/e2e/listings.spec.ts
git commit -m "feat: animate archive reveal and filtering"
```

---

### Task 6: Accessible Table of Contents Indicator

**Files:**
- Modify: `src/components/TableOfContents.astro`
- Modify: `src/styles/motion.css`
- Modify: `tests/e2e/motion.spec.ts`
- Modify: `tests/e2e/article.spec.ts`

**Interfaces:**
- Produces `[data-toc]`, `[data-toc-marker]`, and `[data-toc-link]` markup.
- Active link receives `aria-current="location"`.
- Marker position is updated through CSS custom properties `--toc-marker-y` and `--toc-marker-height`.

- [ ] **Step 1: Write the failing TOC behavior test**

```ts
test('table of contents tracks the current article section', async ({ page }) => {
  await page.goto('/posts/astro-content-architecture')
  const headings = page.locator('.prose h2[id]')
  expect(await headings.count()).toBeGreaterThan(1)

  const secondHeading = headings.nth(1)
  await secondHeading.evaluate((heading) => {
    window.scrollTo({ top: (heading as HTMLElement).offsetTop - window.innerHeight * 0.2 })
  })
  const id = await secondHeading.getAttribute('id')
  await expect(page.locator(`[data-toc-link][href="#${id}"]`)).toHaveAttribute('aria-current', 'location')
  await expect(page.locator('[data-toc-marker]')).toBeVisible()
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `pnpm exec playwright test tests/e2e/motion.spec.ts --project=desktop --grep "table of contents"`

Expected: FAIL because the links never receive `aria-current` and the marker is absent.

- [ ] **Step 3: Add semantic marker markup**

```astro
<nav class="toc" aria-label="文章目录" data-toc>
  <p>On this page</p>
  <span class="toc-marker" data-toc-marker aria-hidden="true"></span>
  <ol>
    {visibleHeadings.map((heading) => (
      <li data-depth={heading.depth}>
        <a href={`#${heading.slug}`} data-toc-link>{heading.text}</a>
      </li>
    ))}
  </ol>
</nav>
```

- [ ] **Step 4: Implement section observation**

```ts
document.querySelectorAll<HTMLElement>('[data-toc]').forEach((toc) => {
  const links = Array.from(toc.querySelectorAll<HTMLAnchorElement>('[data-toc-link]'))
  const headings = links
    .map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))))
    .filter((heading): heading is HTMLElement => heading !== null)
  const marker = toc.querySelector<HTMLElement>('[data-toc-marker]')

  const setActive = (id: string) => {
    const active = links.find((link) => decodeURIComponent(link.hash.slice(1)) === id)
    if (!active) return
    links.forEach((link) => link.removeAttribute('aria-current'))
    active.setAttribute('aria-current', 'location')
    toc.style.setProperty('--toc-marker-y', `${active.offsetTop}px`)
    toc.style.setProperty('--toc-marker-height', `${active.offsetHeight}px`)
  }

  if (!('IntersectionObserver' in window) || headings.length === 0) {
    if (headings[0]) setActive(headings[0].id)
    return
  }

  const observer = new IntersectionObserver((entries) => {
    const entering = entries
      .filter((entry) => entry.isIntersecting)
      .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top)
    if (entering[0]) setActive((entering[0].target as HTMLElement).id)
  }, { rootMargin: '-18% 0px -68% 0px', threshold: 0 })

  headings.forEach((heading) => observer.observe(heading))
  setActive(headings[0].id)
  window.addEventListener('resize', () => {
    const current = links.find((link) => link.hasAttribute('aria-current'))
    if (current) setActive(decodeURIComponent(current.hash.slice(1)))
  })
})
```

Remove the attribute from inactive links, then explicitly set the active value to `location`; do not leave `aria-current="true"`.

- [ ] **Step 5: Style the marker and active link**

```css
.toc { position: relative; }
.toc-marker {
  position: absolute;
  left: 0;
  top: 0;
  width: 2px;
  height: var(--toc-marker-height, 1.2rem);
  border-radius: 2px;
  background: var(--accent);
  transform: translateY(var(--toc-marker-y, 0));
  transition: transform var(--duration-micro) var(--ease-standard), height var(--duration-micro) var(--ease-standard);
}
.toc a[aria-current='location'] { color: var(--text); }
```

Remove the active border color from individual links so the moving marker is the single positional signal; retain the static border as a track.

- [ ] **Step 6: Run article, motion and accessibility tests**

Run: `pnpm exec playwright test tests/e2e/motion.spec.ts tests/e2e/article.spec.ts tests/e2e/accessibility.spec.ts --project=desktop`

Expected: TOC state, code/math rendering and Axe checks PASS.

- [ ] **Step 7: Commit TOC motion**

```powershell
git add src/components/TableOfContents.astro src/styles/motion.css tests/e2e/motion.spec.ts tests/e2e/article.spec.ts
git commit -m "feat: track article sections in the toc"
```

---

### Task 7: Theme Icon and Link Micro-feedback

**Files:**
- Modify: `src/components/ThemeToggle.astro`
- Modify: `src/styles/motion.css`
- Modify: `tests/e2e/motion.spec.ts`
- Modify: `tests/e2e/shell.spec.ts`

**Interfaces:**
- Theme icon states use `data-theme-icon="light|dark"` and `data-active="true|false"`.
- Existing navigation remains one button with the same accessible name and click behavior.
- Text arrows consume the `.motion-arrow` class created in Task 2.

- [ ] **Step 1: Add the failing icon-state test**

```ts
test('theme icon states crossfade without changing button geometry', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('button', { name: '切换主题' })
  const before = await button.boundingBox()
  await button.click()
  await expect(page.locator('[data-theme-icon="dark"]')).toHaveAttribute('data-active', 'true')
  await expect(page.locator('[data-theme-icon="light"]')).toHaveAttribute('data-active', 'false')
  expect(await button.boundingBox()).toEqual(before)
})
```

- [ ] **Step 2: Run the test and verify RED**

Run: `pnpm exec playwright test tests/e2e/motion.spec.ts --project=desktop --grep "theme icon"`

Expected: FAIL because icons use `hidden` instead of `data-active`.

- [ ] **Step 3: Keep both icons in one grid cell**

```astro
<button class="icon-button theme-toggle" type="button" aria-label="切换主题" data-theme-toggle>
  <span data-theme-icon="light" data-active="true" aria-hidden="true"><AppIcon name="lucide:sun" /></span>
  <span data-theme-icon="dark" data-active="false" aria-hidden="true"><AppIcon name="lucide:moon" /></span>
</button>
```

Update the existing `updateIcon(theme)` function:

```ts
const updateIcon = (theme: 'light' | 'dark') => {
  document.querySelector<HTMLElement>('[data-theme-icon="light"]')
    ?.setAttribute('data-active', String(theme !== 'dark'))
  document.querySelector<HTMLElement>('[data-theme-icon="dark"]')
    ?.setAttribute('data-active', String(theme === 'dark'))
}
```

- [ ] **Step 4: Add stable icon geometry and motion**

```css
.theme-toggle { grid-template-areas: 'icon'; }
.theme-toggle [data-theme-icon] {
  grid-area: icon;
  transition: opacity var(--duration-micro), transform var(--duration-micro) var(--ease-standard);
}
.theme-toggle [data-active='false'] { opacity: 0; transform: scale(.72) rotate(-22deg); }
.theme-toggle [data-active='true'] { opacity: 1; transform: none; }
```

The global reduced-motion block must remove these transitions.

- [ ] **Step 5: Run shell, motion and accessibility tests**

Run: `pnpm exec playwright test tests/e2e/motion.spec.ts tests/e2e/shell.spec.ts tests/e2e/accessibility.spec.ts --project=desktop`

Expected: theme persistence, button geometry, motion state and Axe tests PASS.

- [ ] **Step 6: Commit micro-feedback**

```powershell
git add src/components/ThemeToggle.astro src/styles/motion.css tests/e2e/motion.spec.ts tests/e2e/shell.spec.ts
git commit -m "feat: refine theme and link microinteractions"
```

---

### Task 8: Full Style Validation and Visual Baselines

**Files:**
- Modify only after visual approval: affected files under `tests/e2e/visual.spec.ts-snapshots/win32/` and `tests/e2e/visual.spec.ts-snapshots/linux/`.

**Interfaces:**
- Consumes all prior tasks.
- Produces a fully green style workspace and reviewed visual baselines.

- [ ] **Step 1: Run static and unit validation**

Run:

```powershell
pnpm check
pnpm test:unit
pnpm build
```

Expected: zero Astro errors/warnings, all unit tests PASS, static build and Pagefind indexing complete.

- [ ] **Step 2: Run all functional browser tests**

Run: `pnpm test:e2e`

Expected: all desktop, mobile and tablet functional tests PASS.

- [ ] **Step 3: Run the existing visual suite without updating**

Run: `pnpm test:visual`

Expected: either all snapshots PASS, or failures are limited to intentional static changes from the TOC marker, filter dot, theme icon stacking, or new reveal-state attributes. Animation timing must not appear because the fixture disables animations and transitions.

- [ ] **Step 4: Perform manual visual inspection**

Start the local server with `pnpm dev --host 127.0.0.1`, then inspect these routes at desktop, tablet and mobile sizes in both themes:

```text
/
/archives
/posts/astro-content-architecture
/tags/visual-novel
```

Also emulate `prefers-reduced-motion: reduce`. Confirm no invisible content, layout shift, horizontal overflow, filter width jump, TOC overlap, or animation collision with the one-minute hero rotation.

- [ ] **Step 5: Update only confirmed visual baselines**

Run: `pnpm exec playwright test tests/e2e/visual.spec.ts --update-snapshots`

Review every changed PNG before staging. Re-run: `pnpm test:visual`.

Expected: all visual comparisons PASS after reviewed updates.

- [ ] **Step 6: Commit visual baselines if any changed**

```powershell
git add tests/e2e/visual.spec.ts-snapshots
git commit -m "test: refresh editorial motion baselines"
```

If no snapshots changed, skip this commit and record that the stable-state visual suite passed unchanged.

- [ ] **Step 7: Run the final style verification gate**

Run:

```powershell
git diff --check main...HEAD
pnpm check
pnpm test:unit
pnpm build
pnpm test:e2e
pnpm test:visual
git status --short
```

Expected: every command exits `0`; worktree contains no uncommitted implementation files.

---

### Task 9: Publish Style Changes, Sync Blog, and Verify Production

**Files:**
- Reuse the style implementation commits without copying `src/content/posts/**`, real images, `src/config/site.ts`, `src/pages/about.astro`, `deploy/**`, Docker files, or production workflows from style.
- Modify blog equivalents of the implementation files listed in Tasks 1–7.
- Modify blog visual snapshots only after inspecting blog-native images and content.

**Interfaces:**
- Consumes the implementation commit range captured from the style worktree base.
- Produces a blog PR containing only reusable motion code plus blog-specific test baselines.

- [ ] **Step 1: Record the style implementation range and publish its branch**

At worktree creation time, save the clean base commit:

```powershell
$STYLE_BASE = git merge-base HEAD main
git log --reverse --oneline "$STYLE_BASE..HEAD"
git push -u origin HEAD
```

Open a style PR, confirm its CI passes, and merge it without squashing so the implementation commit boundaries remain reusable.

- [ ] **Step 2: Create an isolated blog worktree from current remote main**

```powershell
git -C D:/seRver/apps/blog fetch origin
git -C D:/seRver/apps/blog worktree add D:/seRver/apps/blog/.worktrees/editorial-motion -b codex/editorial-motion origin/main
git -C D:/seRver/apps/blog/.worktrees/editorial-motion fetch style main
```

Verify `git status --short` is empty before applying changes.

- [ ] **Step 3: Cherry-pick only implementation commits**

List commits added to style after the plan commit and exclude the design/plan-only commits by subject:

```powershell
git -C D:/seRver/apps/blog/.worktrees/editorial-motion log --reverse --format="%H %s" HEAD..style/main
```

Cherry-pick commits whose subjects are:

```text
feat: add custom ink-line icon language
feat: add native editorial page transitions
feat: add progressive reveal initializer
feat: orchestrate homepage and article entrances
feat: animate archive reveal and filtering
feat: track article sections in the toc
feat: refine theme and link microinteractions
test: refresh editorial motion baselines
```

Skip the final baseline commit if it does not exist. Resolve expected blog-native differences without replacing real posts, images, identity, domain, About content, media CDN configuration, deployment files, or workflows.

- [ ] **Step 4: Adapt tests to real blog content without weakening behavior assertions**

Keep selectors based on semantic roles, stable tag IDs and data attributes. Replace only fixture-specific titles or image paths. The following assertions must remain:

```ts
await expect(page.locator('[data-motion-reveal][data-motion-state="visible"]')).not.toHaveCount(0)
await expect(page.getByRole('button', { name: '视觉小说' })).toHaveAttribute('aria-pressed', 'true')
await expect(page.locator('[data-toc-link][aria-current="location"]')).toHaveCount(1)
await expect(page.locator('[data-theme-icon="dark"]')).toHaveAttribute('data-active', 'true')
```

- [ ] **Step 5: Run the complete blog verification gate**

Run from the blog worktree:

```powershell
pnpm install --frozen-lockfile
pnpm check
pnpm test:unit
pnpm build
pnpm test:e2e
pnpm test:visual
```

Expected: every command exits `0`. Inspect any snapshot differences against the real WebP/CDN images before updating.

- [ ] **Step 6: Commit blog-only adaptations and publish the PR**

```powershell
git add tests src
git diff --cached --check
git commit -m "test: adapt editorial motion to blog content"
git push -u origin codex/editorial-motion
```

If cherry-picks required no blog-specific changes, skip the adaptation commit. Open a draft PR, wait for normal CI with visual-baseline refresh disabled, then mark ready and merge after review.

- [ ] **Step 7: Verify automatic deployment and live behavior**

After merge, wait for the `main` workflow to complete successfully. Verify:

```text
https://gsk.minyako.top/
https://gsk.minyako.top/archives/
https://gsk.minyako.top/posts/astro-content-architecture
```

Production checks:

- HTTP status is `200` for all three routes.
- Homepage source contains `data-motion-reveal`.
- Archive source contains stable tag IDs and motion-enabled post cards.
- Article source contains `data-toc`, `data-toc-marker`, and `data-motion-reveal` only on the header scope.
- The deployed container is healthy and records the merged main SHA.
- `REFRESH_VISUAL_BASELINES` remains `false`.

- [ ] **Step 8: Record the deferred B design boundary**

Confirm the production diff contains no scene curtain, diagonal wipe, generated icon bitmap, B feature flag, or unused image asset. The only retained B material remains Section 10 of the design document.

---

## Final Acceptance Checklist

- [ ] Four original currentColor domain SVGs render before A2 motion is introduced.
- [ ] Home section, archive and tag headings use only the existing Lucide integration.
- [ ] Native same-origin MPA transition is enabled without `ClientRouter`.
- [ ] A2 homepage, archive and article scopes match the approved design.
- [ ] Scroll reveal runs once and never hides content when APIs are unavailable.
- [ ] Archive filter keeps stable tag behavior, semantics and immediate fallback.
- [ ] TOC marker tracks sections and exposes `aria-current="location"`.
- [ ] Existing theme and arrow icons receive stable-size micro-feedback.
- [ ] Reduced-motion disables every new transition.
- [ ] Style and blog checks pass on desktop, tablet, mobile, light and dark themes.
- [ ] B remains documented but absent from production code and assets.

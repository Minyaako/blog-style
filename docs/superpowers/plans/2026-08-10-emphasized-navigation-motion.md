# Emphasized Navigation Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让所有支持与不支持跨文档 View Transition 的浏览器都能感知明确的页面推进动效，并为四大领域切换增加对应领域色反馈。

**Architecture:** 保留 Astro 静态 MPA 和原生 `@view-transition` 支持路径，同时在 `<head>` 中尽早标记 `native|fallback|instant` 能力状态。新增独立 `page-motion.ts` 仅在 fallback 状态拦截合格的同源普通导航，播放退出动画后调用 `location.assign()`；CSS 统一负责原生、回退和领域色幕层的可视效果。

**Tech Stack:** Astro 7、TypeScript 6、CSS View Transitions、CSS keyframes、原生 DOM events、Vitest 4、Playwright 1.61、pnpm 11。

## Global Constraints

- 所有实现先在 `D:/seRver/apps/blog-style/.worktrees/emphasized-motion` 完成，再同步到 `D:/seRver/apps/blog` 的新隔离 worktree。
- Astro 继续使用 `output: 'static'`；不得加入 `ClientRouter`、第三方动画库、新字体、新图标包或图片幕布。
- 精确 token：`--duration-micro: 220ms`、`--duration-enter: 420ms`、`--duration-page: 520ms`、`--duration-exit: 320ms`、`--stagger-step: 90ms`、`--ease-emphasized: cubic-bezier(0.16, 1, 0.3, 1)`。
- 页面和领域幕层动画只使用 `opacity` 与 `transform`；不得动画化布局、模糊或阴影。
- reduced-motion 下不得延迟导航；所有本轮新增动画必须为 `none` 或即时最终状态。
- JavaScript 失败时链接仍是原生 `<a href>`；修饰键、中/右键、`target`、`download`、外链、`mailto:`、`tel:`、同页 hash 与已取消事件不得进入回退动画。
- 回退退出动画完成后使用 `location.assign()`；安全超时不得超过 `420ms`。
- 顶栏保持稳定；文章正文、代码、公式和文章图片不得新增逐项动画。
- 视觉快照继续在禁用动画的稳定帧运行，不接受随机中间帧基线。

## File Structure

- Create `src/scripts/page-motion.ts`: 领域路径推导、导航资格判断、fallback 事件初始化与安全导航。
- Modify `src/layouts/BaseLayout.astro`: `<head>` 早期能力/领域标记与 body 末尾初始化。
- Modify `src/styles/tokens.css`: 强化节奏 token。
- Modify `src/styles/motion.css`: 原生页面推进、fallback 进入/退出、领域色幕层和 reduced-motion。
- Create `tests/unit/page-motion.test.ts`: 纯函数领域映射与导航资格测试。
- Modify `tests/e2e/motion.spec.ts`: 计算 token、fallback 领域切换、入口动画与 reduced-motion 行为。
- Modify only if reviewed static differences exist: `tests/e2e/visual.spec.ts-snapshots/{win32,linux}/...`。

---

### Task 1: Perceptible Page Motion and Safe Navigation Fallback

**Files:**
- Create: `src/scripts/page-motion.ts`
- Modify: `src/layouts/BaseLayout.astro`
- Modify: `src/styles/tokens.css`
- Modify: `src/styles/motion.css`
- Create: `tests/unit/page-motion.test.ts`
- Modify: `tests/e2e/motion.spec.ts`

**Interfaces:**
- Produces `domainFromPathname(pathname: string): DomainKey | undefined`.
- Produces `isEligibleNavigation(event: NavigationEventLike, anchor: NavigationAnchorLike, current: URL): boolean`.
- Produces `initPageMotion(root?: Document): void`.
- Produces root states `data-motion-navigation="native|fallback|instant"`, `data-motion-domain`, `data-motion-target-domain`, and `data-motion-page-state="exiting"`.
- CSS consumes those root states and `--motion-domain-color` without changing document layout.

- [ ] **Step 1: Complete the failing browser contract tests**

Keep the already-written token and fallback domain test in `tests/e2e/motion.spec.ts`. Make the reduced-motion pseudo-element assertion behaviorally meaningful:

```ts
test('reduced motion keeps fallback navigation instantaneous', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await disableDocumentViewTransitions(page)
  await page.goto('/')

  await expect(page.locator('html')).toHaveAttribute('data-motion-navigation', 'instant')
  await expect(page.locator('.page-main')).toHaveCSS('animation-name', 'none')
  await expect.poll(() => page.locator('body').evaluate(
    (body) => getComputedStyle(body, '::before').animationName
  )).toBe('none')
})
```

The token expectation remains:

```ts
expect({
  micro: durationInMilliseconds(values.micro),
  enter: durationInMilliseconds(values.enter),
  page: durationInMilliseconds(values.page),
  stagger: durationInMilliseconds(values.stagger),
  ease: cubicBezierValues(values.ease),
  scope: values.scope,
}).toEqual({
  micro: 220, enter: 420, page: 520, stagger: 90,
  ease: [0.2, 0.8, 0.2, 1], scope: 'page-content',
})
```

- [ ] **Step 2: Write unit tests for domain and navigation safety**

Create `tests/unit/page-motion.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { domainFromPathname, isEligibleNavigation } from '../../src/scripts/page-motion'

const event = (overrides = {}) => ({
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...overrides,
})

const anchor = (href: string, overrides = {}) => ({
  href,
  target: '',
  download: '',
  ...overrides,
})

describe('page motion navigation intent', () => {
  it.each([
    ['/domains/academic', 'academic'],
    ['/domains/engineering/tools', 'engineering'],
    ['/domains/life/', 'life'],
    ['/domains/games/reviews', 'games'],
    ['/archives', undefined],
  ])('maps %s to %s', (pathname, expected) => {
    expect(domainFromPathname(pathname)).toBe(expected)
  })

  it('accepts only ordinary same-origin page navigation', () => {
    const current = new URL('https://example.com/')
    expect(isEligibleNavigation(event(), anchor('https://example.com/archives'), current)).toBe(true)
    expect(isEligibleNavigation(event({ ctrlKey: true }), anchor('https://example.com/archives'), current)).toBe(false)
    expect(isEligibleNavigation(event({ button: 1 }), anchor('https://example.com/archives'), current)).toBe(false)
    expect(isEligibleNavigation(event(), anchor('https://elsewhere.example/'), current)).toBe(false)
    expect(isEligibleNavigation(event(), anchor('mailto:test@example.com'), current)).toBe(false)
    expect(isEligibleNavigation(event(), anchor('https://example.com/#main-content'), current)).toBe(false)
    expect(isEligibleNavigation(event(), anchor('https://example.com/archive.zip', { download: 'archive.zip' }), current)).toBe(false)
    expect(isEligibleNavigation(event(), anchor('https://example.com/archives', { target: '_blank' }), current)).toBe(false)
  })
})
```

- [ ] **Step 3: Run the focused tests and verify RED**

Run:

```powershell
pnpm exec vitest run tests/unit/page-motion.test.ts
pnpm exec playwright test tests/e2e/motion.spec.ts --project=desktop --grep "motion foundation|fallback navigation|reduced motion keeps fallback"
```

Expected: unit test fails because `page-motion.ts` does not exist; browser tests fail because the new tokens/root states/fallback animations do not exist.

- [ ] **Step 4: Implement domain mapping and navigation qualification**

Create `src/scripts/page-motion.ts` with these public types and functions:

```ts
import type { DomainKey } from '../config/taxonomy'

export interface NavigationEventLike {
  defaultPrevented: boolean
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

export interface NavigationAnchorLike {
  href: string
  target: string
  download: string
}

const domainPattern = /^\/domains\/(academic|engineering|life|games)(?:\/|$)/

export function domainFromPathname(pathname: string): DomainKey | undefined {
  return domainPattern.exec(pathname)?.[1] as DomainKey | undefined
}

export function isEligibleNavigation(
  event: NavigationEventLike,
  anchor: NavigationAnchorLike,
  current: URL,
): boolean {
  if (event.defaultPrevented || event.button !== 0) return false
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  if (anchor.target || anchor.download) return false

  const target = new URL(anchor.href, current)
  if (!['http:', 'https:'].includes(target.protocol) || target.origin !== current.origin) return false
  if (target.pathname === current.pathname && target.search === current.search && target.hash) return false
  return target.href !== current.href
}
```

- [ ] **Step 5: Implement the fallback initializer**

Continue in `src/scripts/page-motion.ts`:

```ts
const fallbackTimeout = 420

export function initPageMotion(root: Document = document): void {
  const html = root.documentElement
  if (html.dataset.motionNavigation !== 'fallback' || html.dataset.motionNavigationInitialized === 'true') return
  html.dataset.motionNavigationInitialized = 'true'

  root.addEventListener('click', (event) => {
    const mouseEvent = event as MouseEvent
    const target = event.target
    if (!(target instanceof Element)) return
    const link = target.closest<HTMLAnchorElement>('a[href]')
    if (!link || !isEligibleNavigation(mouseEvent, link, new URL(location.href))) return

    event.preventDefault()
    if (html.dataset.motionPageState === 'exiting') return

    const url = new URL(link.href, location.href)
    const domain = link.dataset.domain ?? domainFromPathname(url.pathname)
    if (domain) html.dataset.motionTargetDomain = domain
    html.dataset.motionPageState = 'exiting'

    let navigated = false
    const navigate = () => {
      if (navigated) return
      navigated = true
      main?.removeEventListener('animationend', handleAnimationEnd)
      location.assign(url.href)
    }

    const main = root.querySelector<HTMLElement>('.page-main')
    const handleAnimationEnd = (animationEvent: AnimationEvent) => {
      if (
        animationEvent.target === main &&
        animationEvent.animationName === 'motion-fallback-page-out'
      ) navigate()
    }

    main?.addEventListener('animationend', handleAnimationEnd)
    window.setTimeout(navigate, fallbackTimeout)
  })
}
```

- [ ] **Step 6: Mark capability and current domain before first paint**

Add this inline script after the theme bootstrap in `BaseLayout.astro`:

```astro
<script is:inline>
  (() => {
    const root = document.documentElement
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    root.dataset.motionNavigation = reduced
      ? 'instant'
      : typeof document.startViewTransition === 'function' ? 'native' : 'fallback'

    const domain = /^\/domains\/(academic|engineering|life|games)(?:\/|$)/.exec(location.pathname)?.[1]
    if (domain) root.dataset.motionDomain = domain
  })()
</script>
```

Update the body script:

```astro
<script>
  import { initPageMotion } from '../scripts/page-motion'
  import { initRevealMotion } from '../scripts/motion'
  initPageMotion()
  initRevealMotion()
</script>
```

- [ ] **Step 7: Add the exact motion tokens**

Replace the current motion values in `tokens.css`:

```css
--duration-micro: 220ms;
--duration-enter: 420ms;
--duration-page: 520ms;
--duration-exit: 320ms;
--stagger-step: 90ms;
--ease-emphasized: cubic-bezier(0.16, 1, 0.3, 1);
```

Retain `--ease-standard` for existing microinteractions.

- [ ] **Step 8: Implement native and fallback paper motion**

Update `motion.css` with these page keyframes and states:

```css
::view-transition-old(page-content) {
  animation: motion-page-out var(--duration-exit) var(--ease-standard) both;
}

::view-transition-new(page-content) {
  animation: motion-page-in var(--duration-page) var(--ease-emphasized) both;
}

@keyframes motion-page-out {
  to { opacity: 0; transform: translateY(-12px) scale(.985); }
}

@keyframes motion-page-in {
  from { opacity: 0; transform: translateY(24px) scale(.985); }
}

html[data-motion-navigation='fallback'] .page-main {
  animation: motion-fallback-page-in var(--duration-page) var(--ease-emphasized) both;
}

html[data-motion-page-state='exiting'] .page-main {
  animation: motion-fallback-page-out var(--duration-exit) var(--ease-standard) both;
  pointer-events: none;
}

@keyframes motion-fallback-page-in {
  from { opacity: 0; transform: translateY(24px) scale(.985); }
}

@keyframes motion-fallback-page-out {
  to { opacity: 0; transform: translateY(-12px) scale(.985); }
}
```

- [ ] **Step 9: Implement the domain veil**

Add domain color mapping and the fixed pseudo-element:

```css
html[data-motion-domain='academic'] { --motion-domain-color: var(--academic); }
html[data-motion-domain='engineering'] { --motion-domain-color: var(--engineering); }
html[data-motion-domain='life'] { --motion-domain-color: var(--life); }
html[data-motion-domain='games'] { --motion-domain-color: var(--games); }

html[data-motion-target-domain='academic'] { --motion-domain-color: var(--academic); }
html[data-motion-target-domain='engineering'] { --motion-domain-color: var(--engineering); }
html[data-motion-target-domain='life'] { --motion-domain-color: var(--life); }
html[data-motion-target-domain='games'] { --motion-domain-color: var(--games); }

html[data-motion-navigation='fallback'] body::before {
  position: fixed;
  z-index: 1000;
  inset: 0;
  background: var(--motion-domain-color, var(--accent));
  content: '';
  opacity: 0;
  pointer-events: none;
  transform: scaleX(0);
  transform-origin: right center;
}

html[data-motion-navigation='fallback'][data-motion-domain] body::before {
  animation: motion-domain-arrive var(--duration-page) var(--ease-emphasized) both;
  transform-origin: left center;
}

html[data-motion-navigation='fallback'][data-motion-page-state='exiting'] body::before {
  animation: motion-domain-depart var(--duration-exit) var(--ease-emphasized) both;
}

@keyframes motion-domain-depart {
  0% { opacity: 0; transform: scaleX(0); }
  70% { opacity: .14; transform: scaleX(1); }
  100% { opacity: .08; transform: scaleX(1); }
}

@keyframes motion-domain-arrive {
  0% { opacity: .12; transform: scaleX(1); }
  100% { opacity: 0; transform: scaleX(1); }
}
```

- [ ] **Step 10: Make reduced motion truly instantaneous for this layer**

Inside the existing reduced-motion block add:

```css
html[data-motion-navigation='instant'] .page-main,
html[data-motion-navigation='instant'] body::before,
html[data-motion-navigation='fallback'] .page-main,
html[data-motion-navigation='fallback'] body::before {
  animation: none !important;
}
```

Do not change the previously user-deferred TOC/filter transition decision in this follow-up.

- [ ] **Step 11: Run focused GREEN checks**

Run:

```powershell
pnpm exec vitest run tests/unit/page-motion.test.ts
pnpm exec playwright test tests/e2e/motion.spec.ts --project=desktop
pnpm check
```

Expected: all page-motion unit tests and all desktop motion behavior tests pass; Astro reports zero diagnostics.

- [ ] **Step 12: Commit the feature**

```powershell
git add src/scripts/page-motion.ts src/layouts/BaseLayout.astro src/styles/tokens.css src/styles/motion.css tests/unit/page-motion.test.ts tests/e2e/motion.spec.ts
git diff --cached --check
git commit -m "feat: strengthen page and domain transitions"
```

---

### Task 2: Style Validation and Visual Review

**Files:**
- Modify only if reviewed static differences exist: `tests/e2e/visual.spec.ts-snapshots/win32/*.png`
- Preserve: all existing source/content/config/media/deploy files outside Task 1.

**Interfaces:**
- Consumes Task 1 root data states and motion tokens.
- Produces a clean, reviewed style branch ready for reuse.

- [ ] **Step 1: Run the complete style gate**

```powershell
pnpm check
pnpm test:unit
pnpm build
pnpm test:e2e
pnpm test:visual
git diff --check origin/main...HEAD
```

Expected: every command exits `0`; Pagefind's existing zh-cn stemming note is informational.

- [ ] **Step 2: Perform real-browser motion checks**

Use a browser without `document.startViewTransition` and inspect:

```text
/ → /archives/
/ → /domains/academic/
/domains/academic/ → /domains/games/
```

At desktop and mobile widths, light and dark themes, confirm visible page exit/entry, correct domain color, stable header, no flash of hidden content, no double navigation, and no horizontal overflow. Repeat with reduced-motion and confirm immediate navigation with no veil.

- [ ] **Step 3: Review visual snapshot output before updating**

Run `pnpm test:visual` without update first. Since the fixture disables animations, expected outcome is unchanged snapshots. If static differences appear, inspect expected/actual/diff for every changed PNG before running:

```powershell
pnpm exec playwright test tests/e2e/visual.spec.ts --update-snapshots
pnpm test:visual
```

- [ ] **Step 4: Commit only reviewed baselines if necessary**

```powershell
git add tests/e2e/visual.spec.ts-snapshots/win32
git commit -m "test: refresh emphasized motion baselines"
```

Skip this commit when no snapshot changed.

- [ ] **Step 5: Request broad code review**

Review `origin/main...HEAD` for navigation semantics, fallback timing, reduced-motion, duplicate listeners, cross-page state, performance, test behavior, and spec compliance. Resolve every Important finding before publication.

---

### Task 3: Style-First Publication, Blog Sync, and Production Verification

**Files:**
- Reuse Task 1 implementation commit and optional Task 2 baseline commit.
- Preserve blog `src/content/**`, `src/config/site.ts`, media/CDN files, About content, Docker/deploy files, and workflows.
- Adapt only blog-native behavior tests and reviewed Win32/Linux baselines when necessary.

**Interfaces:**
- Consumes the reviewed style commit range.
- Produces merged style/blog PRs and a healthy production deployment.

- [ ] **Step 1: Publish and merge the style PR**

```powershell
git push -u origin codex/emphasized-motion
gh pr create --repo Minyaako/blog-style --base main --head codex/emphasized-motion --title "feat: strengthen page and domain transitions"
gh pr checks --repo Minyaako/blog-style --watch
```

Merge with a merge commit after CI passes so reusable commit boundaries remain visible.

- [ ] **Step 2: Create a fresh blog worktree from current remote main**

```powershell
git -C D:/seRver/apps/blog fetch origin main
git -C D:/seRver/apps/blog worktree add D:/seRver/apps/blog/.worktrees/emphasized-motion -b codex/emphasized-motion origin/main
```

Verify the new worktree is clean before applying style commits.

- [ ] **Step 3: Apply only reusable commits**

Fetch the merged style branch into the blog object database and cherry-pick `feat: strengthen page and domain transitions` plus an optional reviewed baseline commit. Resolve conflicts by preserving real blog content, CDN helpers, identity, deployment, and workflows.

- [ ] **Step 4: Run the full blog gate**

```powershell
pnpm install --frozen-lockfile
pnpm check
pnpm test:unit
pnpm build
pnpm test:e2e
pnpm test:visual
```

Inspect Win32/Linux snapshot differences against actual blog imagery before updating.

- [ ] **Step 5: Publish, merge, and wait for production**

Push `codex/emphasized-motion`, open a draft blog PR, wait for verify, mark ready, merge with a merge commit, and wait for verify/publish-media/publish-image/deploy-production to succeed.

- [ ] **Step 6: Verify production behavior**

Confirm merged SHA and healthy container, then check:

```text
https://gsk.minyako.top/
https://gsk.minyako.top/archives/
https://gsk.minyako.top/domains/academic/
https://gsk.minyako.top/domains/games/
```

All routes must return `200`. In a browser without `document.startViewTransition`, confirm fallback root states, visible generic and domain transitions, correct target-domain color, and no duplicate navigation. Under reduced-motion confirm `instant` state and no page/veil animation. Preserve `REFRESH_VISUAL_BASELINES=false`.

---

## Final Acceptance Checklist

- [ ] Page motion is visibly perceptible at `520ms` with `24px` entry and `12px` exit movement.
- [ ] Browsers lacking `document.startViewTransition` receive a working fallback transition.
- [ ] Academic, engineering, life, and games transitions use their existing domain colors.
- [ ] Modified/middle clicks, external links, downloads, targets, mail/tel links, and same-page hashes keep native behavior.
- [ ] reduced-motion navigation is immediate and shows no page or veil animation.
- [ ] No SPA router, animation dependency, new asset, content change, or deployment/config drift is introduced.
- [ ] Style and blog checks pass across desktop, tablet, mobile, light, dark, and Linux/Win32 snapshots.
- [ ] Both PRs merge and production deploys the final main SHA with a healthy container.

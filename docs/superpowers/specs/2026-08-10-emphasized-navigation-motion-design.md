# 强化页面与领域切换动效设计

## 1. 背景与目标

当前博客的内容显现时长为 `260ms`，页面转场时长为 `320ms`，页面位移仅 `4–10px`。线上诊断确认用户当前浏览器未提供 `document.startViewTransition`，因此现有跨文档 View Transition 实际不触发；四大领域链接仍是普通整页跳转。这同时解释了“页面动效太轻微”和“大类之间切换仍然干硬”。

本轮目标是让页面切换具备明确但不拖沓的“纸页推进”感，并让进入学术、技术、生活、游戏四大领域时出现对应领域色反馈。实现继续保持 Astro 静态输出、原生链接语义、无第三方动画依赖和渐进增强。

## 2. 设计方向

设计语言仍是克制的编辑部纸面风格，签名动作改为“纸页推进＋领域色接管”：

- 普通页面切换：旧页向上轻退并缩小，新页从下方更明显地进入。
- 领域切换：退出时叠加一次低透明度、横向铺开的领域色幕层；目标领域页加载时以相同颜色完成到达反馈。
- 页面内部模块：维持现有一次性显现机制，但加长时长与错峰，让模块层级可被感知。
- 顶栏继续稳定，不参与大幅移动，避免整页漂移和晕动感。

## 3. 动效节奏

统一 token 调整为：

```css
--duration-micro: 220ms;
--duration-enter: 420ms;
--duration-page: 520ms;
--duration-exit: 320ms;
--stagger-step: 90ms;
--ease-emphasized: cubic-bezier(0.16, 1, 0.3, 1);
```

原生跨文档转场：

- 旧页：`opacity: 1 → 0`，`translateY(0 → -12px)`，`scale(1 → .985)`。
- 新页：从 `opacity: 0`、`translateY(24px)`、`scale(.985)` 进入。

回退转场：

- 退出阶段持续 `320ms`，完成后才调用 `location.assign()`。
- 新页面加载后播放 `520ms` 进入动画。
- 领域幕层只使用 `opacity` 与 `transform: scaleX()`，不改变布局。
- 幕层最大透明度保持在约 `0.12–0.16`，不遮蔽正文，也不使用模糊或重阴影。

## 4. 能力检测与初始化

`BaseLayout.astro` 在 `<head>` 中尽早设置页面状态，避免首次绘制后才添加进入动画：

- reduced-motion：`data-motion-navigation="instant"`。
- 提供 `document.startViewTransition`：`data-motion-navigation="native"`。
- 不提供该 API：`data-motion-navigation="fallback"`。

同时从当前 URL 推导 `data-motion-domain="academic|engineering|life|games"`。领域颜色继续来自现有 `--academic`、`--engineering`、`--life`、`--games` token，不新增色板。

## 5. 导航回退层

新增独立的 `src/scripts/page-motion.ts`，暴露 `initPageMotion()`，只在 `fallback` 状态注册一次点击监听器。

仅拦截以下导航：

- 同源 HTTP(S) 链接；
- 鼠标左键或键盘生成的普通 click；
- 当前页面之外的真实路径导航。

以下情况保持浏览器原生行为：

- `Ctrl`、`Meta`、`Shift`、`Alt` 修饰键；
- 中键或右键；
- `target`、`download`、外链、`mailto:`、`tel:`；
- 同页 hash 跳转；
- reduced-motion；
- 已被其他逻辑 `preventDefault()` 的事件。

普通导航设置 `data-motion-page-state="exiting"`。目标 URL 属于四大领域时，额外设置 `data-motion-target-domain`。退出动画结束后使用 `location.assign()`，保留浏览器历史和静态 MPA 行为；另设略长于动画的安全超时，避免异常动画事件阻断导航。

## 6. 领域色映射

领域由 URL 第一、二级路径推导：

```text
/domains/academic/**    → academic
/domains/engineering/** → engineering
/domains/life/**        → life
/domains/games/**       → games
```

首页领域卡片现有 `data-domain` 可直接提供目标领域；其他链接统一回退到 URL 推导。不存在领域时使用普通强调色，但不显示领域专属到达动画。

## 7. 无障碍与降级

- `prefers-reduced-motion: reduce` 下不注册延迟导航，所有新页面、幕层和模块动画均为即时状态。
- JavaScript 失败时链接仍然是原生 `<a href>`，不会失去导航能力。
- 焦点、可访问名称、标题层级和浏览器历史不变。
- 幕层 `pointer-events: none`，不进入可访问树，也不阻断交互。
- 退出状态期间只短暂禁止 `.page-main` 重复交互，安全超时保证必然导航。

## 8. 自动化验证

Playwright 行为测试覆盖：

1. 计算后的 token 为 `220/420/520/90ms`。
2. 删除 `Document.prototype.startViewTransition` 后，页面进入 `fallback` 状态并播放明确的页面进入动画。
3. 点击学术领域卡片时先出现 `exiting` 与 `academic` 目标状态，再导航到学术页。
4. 学术页包含 `data-motion-domain="academic"`，并播放领域色到达动画。
5. reduced-motion 下状态为 `instant`，页面与幕层动画均为 `none`。
6. 修饰键、外链、同页 hash 与下载链接不进入延迟导航路径。
7. 现有首页显现、归档筛选、TOC、主题、无障碍与视觉测试继续通过。

视觉检查覆盖首页到四领域的切换、普通顶栏导航、桌面与手机、明暗主题、标准和 reduced-motion。静态截图仍在禁用动画的稳定帧运行，因此不应因动画中间帧产生随机基线。

## 9. 双仓与发布

继续采用 style-first：

1. 在 `blog-style` 的 `codex/emphasized-motion` worktree 完成行为和视觉验证。
2. 独立审查后通过 PR 合并 style。
3. 从最新 blog main 创建新 worktree，只同步动效脚本、样式、布局和测试；保留真实内容、CDN、身份、部署和工作流。
4. 完整 CI 通过后合并并验证生产路由与实际浏览器动效。

## 10. 非目标

- 不引入 SPA 路由或 `ClientRouter`。
- 不引入动画库、图片幕布或 B 方案场景转场。
- 不为每个链接设计不同动画。
- 不延长 reduced-motion 导航。
- 不修改文章内容、图片、标签注册表、评论或发布后台。

# BFCache CI test correction report

## Scope

Only `tests/e2e/motion.spec.ts` changed. No production code or visual snapshots changed.

## RED evidence and root cause

The original CI-equivalent command was reproduced with bundled Chromium:

```powershell
$env:CI='1'; pnpm exec playwright test tests/e2e/motion.spec.ts --project=desktop --grep "fallback Back restores"
```

It failed at the BFCache assertion with `persisted: false` and a non-null
`notRestoredReasons` object whose reason was `masked`, matching CI run
31330812591. This is a Chromium/automation BFCache eligibility outcome, not a
product failure. `masked` may be a user-agent-specific reason, and neither the
application nor this test controls whether a particular browser preserves the
document in BFCache.

## Deterministic product contract

The replacement test loads the real fallback page, sets its actual transient
motion attributes to `exiting` and `academic`, then dispatches a real
`PageTransitionEvent('pageshow', { persisted: true })` on that page's real
`window`. It does not mock or replace the registered production handler.

It asserts the observable contract of the handler:

- both transient attributes are cleared;
- `.page-main` is visible with opacity `1`, identity computed transform
  `matrix(1, 0, 0, 1, 0, 0)`, and `pointer-events: auto`;
- the page remains operable (`.domain-card[data-domain="academic"]` accepts a
  trial click).

The transform is Chromium's computed-style serialization of the normal
identity transform, rather than the source-level `none` spelling. If the
production `pageshow` handler is deleted or no longer clears the attributes,
the two attribute assertions fail (and the exiting CSS also leaves the page
hidden/non-interactive), so the regression is protected without testing
Playwright's BFCache behavior.

## GREEN verification

All commands ran without snapshot refresh:

| Command | Result |
| --- | --- |
| `$env:CI='1'; pnpm exec playwright test tests/e2e/motion.spec.ts --project=desktop --project=mobile --project=tablet --grep "persisted pageshow clears"` | 3 passed |
| `$env:CI='1'; pnpm test:e2e` | 123 passed |
| `$env:CI='1'; pnpm test:visual` | 42 passed |
| `pnpm check` | 0 errors, 0 warnings, 0 hints |
| `git diff --check` | passed |

## Self-review and concerns

The original non-deterministic `goBack` and cache-eligibility assertion was
removed; the new test directly exercises the registered application lifecycle
listener and maintains the visible/interactivity assertions. The only concern
is intentional: this test does not assert that a particular automated Chromium
run enters BFCache, because that browser capability is external to the product
contract and was the source of CI flakiness.

## Fix round 1

### Finding

The two transient-state assertions could pass if the attributes remained in the
DOM with empty-string values. The contract requires both
`data-motion-page-state` and `data-motion-target-domain` to be removed, not
merely to stop matching their previous values.

### Change

`tests/e2e/motion.spec.ts` now reads each attribute from the live `<html>` DOM
element with `getAttribute(...)` and asserts that the returned value is `null`.
This distinguishes a removed attribute from an attribute whose value is `''`.

### Verification

| Command | Result |
| --- | --- |
| `$env:CI='1'; pnpm exec playwright test tests/e2e/motion.spec.ts --project=desktop --project=mobile --project=tablet --grep "persisted pageshow clears"` | 3 passed |
| `$env:CI='1'; pnpm test:e2e` | 123 passed |
| `git diff --check` | passed |
| Previous commit visual verification | 42 passed; not rerun because this change only strengthens a non-visual E2E assertion |

### Files and commit

- `tests/e2e/motion.spec.ts`
- `.superpowers/sdd/2026-08-10-emphasized-navigation-motion/bfcache-ci-fix-report.md`
- Commit: `test: require transient motion attribute removal`

### Self-review

Both transient attributes use the same direct DOM absence contract. The test
still dispatches the production `pageshow` handler and preserves the existing
visibility and interactivity checks. No production code, configuration,
snapshots, or other tests changed. The only remaining concern is intentional:
automated Chromium BFCache eligibility itself is not asserted, because it is
outside the deterministic product contract.

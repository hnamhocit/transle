# transle

A tiny TypeScript-first i18n toolkit for modern web apps — compile-time key and interpolation checks, pluralization, lazy-loaded locales, and SSR-safe persistence with zero runtime dependencies.

Website: [transle.vercel.app](https://transle.vercel.app)

## Install

```bash
npm install @hnamhocit/transle
```

If you use the React hook entry:

```bash
npm install @hnamhocit/transle react
```

Transle targets ES2022 runtimes (Node.js 16.9 or newer). Type-safe literal
inference requires TypeScript 5.0 or newer. The React entry supports React 18+
and treats React as an optional peer dependency.

## Bundle Size

Measured from a production build using the reproducible commands
`npm ci --prefix benchmarks && npm run build && npm run bench`. The benchmark
bundles a small app using each entry with esbuild 0.25.12, minification, tree
shaking, the ES2022 browser target, and gzip level 9. React is external to the
React entry bundle because it is a peer dependency.

| Entry | Raw size | Gzip size |
|---|---:|---:|
| Core | 6,483 bytes | 2,680 bytes |
| React | 6,789 bytes | 2,807 bytes |

These are app bundle measurements for the benchmark fixture, not the on-disk
package file sizes. See [`benchmarks/results.json`](benchmarks/results.json) for
the full methodology and raw output.

## Quick Start

```ts
import { createI18n } from "@hnamhocit/transle";

const i18n = createI18n({
  defaultLocale: "en",
  messages: {
    en: {
      nav: {
        home: "Home",
      },
      common: {
        hello: "Hello {name}",
      },
    },
    vi: {
      nav: {
        home: "Trang chủ",
      },
      common: {
        hello: "Xin chào {name}",
      },
    },
  },
});

i18n.t("nav.home");
// "Home"

i18n.t("common.hello", { name: "Nam" });
// "Hello Nam" — TypeScript requires `{ name: string | number | boolean }`!

await i18n.setLocale("vi");

i18n.t("nav.home");
// "Trang chủ"
```

## Strict Type-Safe Interpolation & Pluralization

Placeholder variables are extracted from your message strings at compile time:

```ts
const i18n = createI18n({
  defaultLocale: "en",
  messages: {
    en: {
      inbox: {
        summary:
          "{name} has {count, plural, =0 {no messages} one {# message} other {# messages}}",
      },
    },
  },
});

i18n.t("inbox.summary", { name: "Nam", count: 0 });
// "Nam has no messages"

i18n.t("inbox.summary", { name: "Nam", count: 1 });
// "Nam has 1 message"

i18n.t("inbox.summary", { name: "Nam", count: 3 });
// "Nam has 3 messages"

// TypeScript compile-time errors:
// i18n.t("inbox.summary"); // missing params
// i18n.t("inbox.summary", { name: "Nam" }); // missing `count`
// i18n.t("inbox.summary", { name: "Nam", count: "3" }); // `count` must be `number`
```

Pluralization uses `Intl.PluralRules` for the active locale (`zero`, `one`, `two`, `few`, `many`, `other`) plus exact matches (`=0`, `=1`, ...), and replaces `#` with the count.

Placeholders are required unless the message type has widened to a general
`string`. Nested paths such as `{user.name}` take nested objects, and repeated
placeholders only require one value. String, number, and boolean values are
supported. Transle has no optional-placeholder syntax. At runtime, a missing,
`null`, or `undefined` value leaves its `{placeholder}` text unchanged; in
development mode it also warns.

To render literal braces without triggering interpolation, double them: `"Use {{name}} in templates"` renders as `"Use {name} in templates"` and requires no params.

## Intl Formatting Helpers

All `Intl.*` formatters are cached internally per `${locale}:${options}` (bounded LRU-style cache, 0 dependencies) for fast repeated rendering across long lists.

```ts
const i18n = createI18n({
  defaultLocale: "vi",
  timeZone: "Asia/Ho_Chi_Minh", // Prevents SSR UTC vs client timezone mismatch
  messages: { vi },
});

// Numbers & Currency (currency is decoupled from locale)
i18n.formatNumber(1234567.89);
i18n.formatCurrency(1299000, "VND");                         // "1.299.000 ₫"
i18n.formatCurrency(49.5, "USD");                            // "49,50 US$"
i18n.formatCurrency(1500000, "VND", { notation: "compact" }); // "1,5 Tr ₫"

// Dates (uses config.timeZone unless overridden)
i18n.formatDate("2026-01-15T20:00:00Z", { dateStyle: "medium" });
i18n.formatDate("2026-01-15T20:00:00Z", { dateStyle: "medium", timeZone: "UTC" });

// Relative time, lists & display names
i18n.formatRelativeTime(-2, "hour");                         // "2 giờ trước"
i18n.formatRelativeTime(-1, "day", { numeric: "auto" });     // "Hôm qua"
i18n.formatList(["A", "B", "C"]);                            // "A, B và C"
i18n.formatDisplayName("ja");                                // "Tiếng Nhật"
i18n.formatDisplayName("JP", { type: "region" });            // "Nhật Bản"
```

## Locale Key Parity

Ensure secondary locale files stay in sync with your default locale at compile time:

```ts
// locales/vi.ts
import { createLocale } from "@hnamhocit/transle";
import type en from "./en";

export default createLocale<typeof en>()({
  common: {
    hello: "Xin chào {name}",
  },
  auth: {
    signIn: "Đăng nhập",
  },
});
// TypeScript error if any key from `en` is missing!
```

## Async Lazy Loaders

Bundle only your `defaultLocale` upfront and dynamically load other locales on demand:

```ts
import { createI18n } from "@hnamhocit/transle/react";
import en from "./locales/en";

export const useI18n = createI18n({
  defaultLocale: "en",
  fallbackLocale: "en",
  persist: true,
  messages: { en },
  loaders: {
    vi: () => import("./locales/vi"),
    ja: () => import("./locales/ja.json"),
  },
});

// Loads `./locales/vi` once, caches it, and updates subscribers
await useI18n.setLocale("vi");
```

- `loaders` accepts functions returning `Promise<MessageTree | { default: MessageTree }>`. ESM dynamic imports work directly; a fetch loader must return parsed locale JSON rather than the `Response` object.
- Concurrent requests are deduplicated and race conditions are handled so the latest `setLocale` call always wins.
- Use `i18n.isLoading()` to check if a locale chunk is currently loading, or `i18n.loadLocale("vi")` to preload without switching.
- A loader rejection is returned to the caller and can be retried by calling `setLocale()` or `loadLocale()` again. React's automatic hydration reports a rejected load to the console and keeps the current locale.

## React & SSR-Safe Persistence (Next.js / Astro)

```tsx
import { createI18n } from "@hnamhocit/transle/react";
import en from "./locales/en";

const useI18n = createI18n({
  defaultLocale: "en",
  persist: true,
  messages: { en },
  loaders: {
    vi: () => import("./locales/vi"),
  },
});

export function Greeting() {
  const i18n = useI18n();

  return (
    <div>
      <p>{i18n.t("common.hello", { name: "Nam" })}</p>
      <button
        onClick={() => {
          void i18n.setLocale("vi").catch(console.error);
        }}
      >
        VI
      </button>
      <button onClick={() => i18n.setLocale("en")}>EN</button>
    </div>
  );
}
```

When `persist: true` (or `persist: { key: "app_locale" }`) or `detectBrowserLocale: true` is enabled:
- Initial server render and client hydration **always** render `defaultLocale` via `useSyncExternalStore`'s `getServerSnapshot` — zero hydration mismatches in Next.js or Astro.
- After hydration, `useI18n()` automatically runs `i18n.hydrate()` inside `useEffect` to restore the persisted locale from `localStorage` (or fall back to `navigator.languages` when `detectBrowserLocale: true`), including lazy-loaded locales.
- In vanilla JS/TS apps, call `await i18n.hydrate()` at startup to restore the persisted/detected locale.

If browser storage is blocked, Transle keeps working without persistence and
prints a warning when `dev: true`. Invalid or unavailable stored locale names
are ignored. A failed lazy load during vanilla `hydrate()` rejects so the
caller can report or retry it.

## One File Per Locale

### TS locale files

```ts
// locales/en.ts
import { defineLocale } from "@hnamhocit/transle";

export default defineLocale({
  common: {
    hello: "Hello {name}",
  },
  auth: {
    signIn: "Sign in",
  },
});
```

```ts
// i18n.ts
import { createI18n, defineMessages } from "@hnamhocit/transle";
import en from "./locales/en";
import vi from "./locales/vi";

export const i18n = createI18n({
  defaultLocale: "en",
  fallbackLocale: "en",
  messages: defineMessages({ en, vi }),
});
```

### JSON locale files

```ts
import { createI18n, defineMessages } from "@hnamhocit/transle";
import en from "./locales/en.json";
import vi from "./locales/vi.json";

const i18n = createI18n({
  defaultLocale: "en",
  fallbackLocale: "en",
  messages: defineMessages({ en, vi }),
});
```

Enable `"resolveJsonModule": true` in `tsconfig.json` for JSON imports.

## API

```ts
import { createI18n, defineLocale, defineMessages } from "@hnamhocit/transle";
import { createI18n as createReactI18n } from "@hnamhocit/transle/react";
```

- `createI18n(config)` from `@hnamhocit/transle` returns an i18n instance.
- `createI18n(config)` from `@hnamhocit/transle/react` returns a React hook with the same instance methods attached.
- `defineLocale(locale)` preserves literal types for per-locale TS files.
- `createLocale<typeof en>()(locale)` enforces full key parity against a schema locale at compile time.
- `defineMessages({ en, vi, ... })` preserves literal types when combining separate locale imports.
- `t(key, params?)` resolves a dot-path key with strict compile-time param and plural validation (`{{var}}` escapes literal braces).
- `formatNumber(value, options?)` formats numbers using cached `Intl.NumberFormat` for the active locale.
- `formatCurrency(value, currency, options?)` formats currency separately from locale (supports `{ notation: "compact" }`).
- `formatDate(value, options?)` formats dates using cached `Intl.DateTimeFormat` with SSR-safe `config.timeZone` fallback.
- `formatRelativeTime(value, unit, options?)` formats relative time via cached `Intl.RelativeTimeFormat`.
- `formatList(values, options?)` formats lists via cached `Intl.ListFormat`.
- `formatDisplayName(code, options?)` formats language/region/currency display names via cached `Intl.DisplayNames` (defaults to `{ type: "language" }`).
- `setLocale(locale)` switches locale (loading lazily if configured in `loaders`) and returns a `Promise<void>`.
- `loadLocale(locale)` preloads a lazy locale without switching to it.
- `hydrate()` restores the persisted locale from `localStorage` (and optional `detectBrowserLocale`) safely on the client.
- `getLocale()` returns the active locale.
- `getLocales()` returns all configured locales (both eager and lazy).
- `isLoading()` returns `true` while a lazy locale is being loaded.
- `subscribe(listener)` listens for locale/loading changes and returns an unsubscribe function.

## Guarantees and Limitations

- Key and parameter inference is strongest when locale messages retain literal
  string types (for example, inline objects or `defineLocale()` results). If a
  message is typed as plain `string`, Transle cannot know its placeholders and
  accepts an optional general parameter object.
- `createLocale<typeof en>()` enforces the same nested key shape. It does not
  compare placeholder names between translated strings, so keep interpolation
  placeholders aligned across locale values.
- `t()` keys come from the default locale and the configured eager fallback
  locale. Lazy loaders add locale names, not additional translation keys.
- Missing runtime keys return their dot path. A configured fallback locale is
  checked before that happens. Development warnings require `dev: true`.
- `t()` returns plain text and does not create HTML. Use React text nodes or
  `textContent` when displaying translated output; Transle does not sanitize
  HTML.
- Invalid Intl locales, options, currencies, dates, plural rules, and
  relative-time units propagate native errors instead of returning a guessed
  string.
- Persistence and browser locale detection happen only when `hydrate()` runs.
  The server snapshot and first client render use `defaultLocale`.

## Package Exports

- `@hnamhocit/transle`
- `@hnamhocit/transle/react`

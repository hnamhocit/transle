# transle

A tiny TypeScript-first i18n toolkit for modern web apps — strict compile-time keys & interpolation params, pluralization, lazy-loaded locales, and SSR-safe persistence with zero dependencies.

Website: [transle.vercel.app](https://transle.vercel.app)

## Install

```bash
npm install @hnamhocit/transle
```

If you use the React hook entry:

```bash
npm install @hnamhocit/transle react
```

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
// "Hello Nam" — TypeScript requires `{ name: string | number }`!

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

To render literal braces without triggering interpolation, double them: `"Use {{name}} in templates"` renders as `"Use {name} in templates"` and requires no params.

## Number & Date Formatting

```ts
i18n.formatNumber(1234567.89, { style: "currency", currency: "USD" });
// "$1,234,567.89" (en) -> adapts automatically when locale changes

i18n.formatDate(new Date(), { dateStyle: "medium" });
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

- `loaders` accepts functions returning `Promise<MessageTree | { default: MessageTree }>` (works with ESM dynamic imports and `fetch`).
- Concurrent requests are deduplicated and race conditions are handled so the latest `setLocale` call always wins.
- Use `i18n.isLoading()` to check if a locale chunk is currently loading, or `i18n.loadLocale("vi")` to preload without switching.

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
      <button onClick={() => i18n.setLocale("vi")}>VI</button>
      <button onClick={() => i18n.setLocale("en")}>EN</button>
    </div>
  );
}
```

When `persist: true` (or `persist: { key: "app_locale" }`) or `detectBrowserLocale: true` is enabled:
- Initial server render and client hydration **always** render `defaultLocale` via `useSyncExternalStore`'s `getServerSnapshot` — zero hydration mismatches in Next.js or Astro.
- After hydration, `useI18n()` automatically runs `i18n.hydrate()` inside `useEffect` to restore the persisted locale from `localStorage` (or fall back to `navigator.languages` when `detectBrowserLocale: true`), including lazy-loaded locales.
- In vanilla JS/TS apps, call `await i18n.hydrate()` at startup to restore the persisted/detected locale.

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
- `formatNumber(value, options?)` formats numbers/currencies using `Intl.NumberFormat` for the active locale.
- `formatDate(value, options?)` formats dates using `Intl.DateTimeFormat` for the active locale.
- `setLocale(locale)` switches locale (loading lazily if configured in `loaders`) and returns a `Promise<void>`.
- `loadLocale(locale)` preloads a lazy locale without switching to it.
- `hydrate()` restores the persisted locale from `localStorage` (and optional `detectBrowserLocale`) safely on the client.
- `getLocale()` returns the active locale.
- `getLocales()` returns all configured locales (both eager and lazy).
- `isLoading()` returns `true` while a lazy locale is being loaded.
- `subscribe(listener)` listens for locale/loading changes and returns an unsubscribe function.

## Package Exports

- `@hnamhocit/transle`
- `@hnamhocit/transle/react`

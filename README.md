# transle

A tiny TypeScript-first i18n toolkit for modern web apps.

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
    },
    vi: {
      nav: {
        home: "Trang chu",
      },
    },
  },
});

i18n.t("nav.home");
// "Home"

i18n.setLocale("vi");

i18n.t("nav.home");
// "Trang chu"
```

## React Usage

```tsx
import { createI18n } from "@hnamhocit/transle/react";

const useI18n = createI18n({
  defaultLocale: "en",
  persist: true,
  messages: {
    en: {
      common: {
        hello: "Hello {name}",
      },
    },
    vi: {
      common: {
        hello: "Xin chao {name}",
      },
    },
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

## JS/TS Only Usage

```ts
import { createI18n } from "@hnamhocit/transle";

const i18n = createI18n({
  defaultLocale: "en",
  messages: {
    en: {
      auth: {
        signIn: "Sign in",
      },
    },
    vi: {
      auth: {
        signIn: "Dang nhap",
      },
    },
  },
});

document.querySelector("#label")!.textContent = i18n.t("auth.signIn");
```

## Fallback Example

```ts
import { createI18n } from "@hnamhocit/transle";

const i18n = createI18n({
  defaultLocale: "vi",
  fallbackLocale: "en",
  messages: {
    en: {
      profile: {
        title: "Profile",
      },
    },
    vi: {
      profile: {},
    },
  },
});

i18n.t("profile.title");
// "Profile"
```

## Interpolation Example

```ts
import { createI18n } from "@hnamhocit/transle";

const i18n = createI18n({
  defaultLocale: "en",
  messages: {
    en: {
      inbox: {
        summary: "{name} has {count} unread messages",
      },
    },
  },
});

i18n.t("inbox.summary", { name: "Nam", count: 3 });
// "Nam has 3 unread messages"
```

## Persist Example

```ts
import { createI18n } from "@hnamhocit/transle";

const i18n = createI18n({
  defaultLocale: "en",
  persist: {
    key: "app_locale",
  },
  messages: {
    en: {
      common: {
        language: "Language",
      },
    },
    vi: {
      common: {
        language: "Ngon ngu",
      },
    },
  },
});

i18n.setLocale("vi");
// saves "vi" into localStorage["app_locale"]
```

## One File Per Locale

### JSON locale files

```ts
import { createI18n, defineMessages } from "@hnamhocit/transle";
import en from "./locales/en.json";
import vi from "./locales/vi.json";

const i18n = createI18n({
  defaultLocale: "en",
  fallbackLocale: "en",
  messages: defineMessages({
    en,
    vi,
  }),
});
```

If you use TypeScript with JSON imports, enable:

```json
{
  "compilerOptions": {
    "resolveJsonModule": true
  }
}
```

Each file should contain only that locale object, for example `en.json`:

```json
{
  "common": {
    "hello": "Hello"
  },
  "auth": {
    "signIn": "Sign in"
  }
}
```

### TS locale files

```ts
// locales/en.ts
import { defineLocale } from "@hnamhocit/transle";

export default defineLocale({
  common: {
    hello: "Hello",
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
  messages: defineMessages({
    en,
    vi,
  }),
});
```

## API

```ts
import { createI18n } from "@hnamhocit/transle";
import { createI18n as createReactI18n } from "@hnamhocit/transle/react";
import { defineLocale, defineMessages } from "@hnamhocit/transle";
```

- `createI18n(config)` from `@hnamhocit/transle` returns an i18n instance.
- `createI18n(config)` from `@hnamhocit/transle/react` returns a React hook with the same instance methods attached.
- `defineLocale(locale)` preserves the locale object shape for per-locale TS files.
- `defineMessages({ en, vi, ... })` keeps message typing when locales come from separate imports.
- `t(key, params?)` resolves a dot-path translation key.
- `setLocale(locale)` updates the current locale and notifies subscribers.
- `getLocale()` returns the current locale.
- `getLocales()` returns every configured locale.
- `subscribe(listener)` listens for locale changes and returns an unsubscribe function.

## Package Exports

- `@hnamhocit/transle`
- `@hnamhocit/transle/react`

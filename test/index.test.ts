import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  createI18n,
  createLocale,
  defineLocale,
  defineMessages,
  type LocaleSchema,
} from "../src";
import { createI18n as createReactI18n } from "../src/react";
import jsonMessages from "./fixtures/messages.json";
import enJson from "./fixtures/locales/en.json";
import viJson from "./fixtures/locales/vi.json";
import enTs from "./fixtures/locales/en";
import viTs from "./fixtures/locales/vi";

const messages = {
  en: {
    nav: {
      home: "Home",
    },
    common: {
      welcome: "Hello {name}",
      summary:
        "{name} has {count, plural, =0 {no messages} one {# message} other {# messages}}",
      files: "{count, plural, one {# file} other {# files}}",
      wordBranch: "{count, plural, one {item} other {items}}",
      nestedVar:
        "{count, plural, one {# alert for {user}} other {# alerts for {user}}}",
    },
    profile: {
      title: "Profile",
    },
  },
  vi: {
    nav: {
      home: "Trang chu",
    },
    common: {
      welcome: "Xin chao {name}",
      summary:
        "{name} co {count, plural, =0 {khong co tin nhan nao} other {# tin nhan}}",
      files: "{count, plural, other {# tep}}",
      wordBranch: "{count, plural, other {muc}}",
      nestedVar: "{count, plural, other {# canh bao cho {user}}}",
    },
    profile: {},
  },
} as const;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createI18n core", () => {
  it('returns the correct string for t("nav.home")', () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages,
    });

    expect(i18n.t("nav.home")).toBe("Home");
  });

  it("changes locale synchronously for eager locales", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages,
    });

    i18n.setLocale("vi");

    expect(i18n.getLocale()).toBe("vi");
    expect(i18n.t("nav.home")).toBe("Trang chu");
  });

  it("uses fallbackLocale when the active locale misses a key", () => {
    const i18n = createI18n({
      defaultLocale: "vi",
      fallbackLocale: "en",
      messages,
    });

    expect(i18n.t("profile.title")).toBe("Profile");
  });

  it("interpolates params into the message", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages,
    });

    expect(i18n.t("common.welcome", { name: "Nam" })).toBe("Hello Nam");
  });

  it("supports pluralization with exact matches, Intl.PluralRules, and nested params", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages,
    });

    expect(i18n.t("common.files", { count: 1 })).toBe("1 file");
    expect(i18n.t("common.files", { count: 5 })).toBe("5 files");

    expect(i18n.t("common.summary", { name: "Nam", count: 0 })).toBe(
      "Nam has no messages",
    );
    expect(i18n.t("common.summary", { name: "Nam", count: 1 })).toBe(
      "Nam has 1 message",
    );
    expect(i18n.t("common.summary", { name: "Nam", count: 3 })).toBe(
      "Nam has 3 messages",
    );

    expect(i18n.t("common.wordBranch", { count: 1 })).toBe("item");
    expect(i18n.t("common.wordBranch", { count: 2 })).toBe("items");

    expect(i18n.t("common.nestedVar", { count: 1, user: "Nam" })).toBe(
      "1 alert for Nam",
    );
    expect(i18n.t("common.nestedVar", { count: 4, user: "Nam" })).toBe(
      "4 alerts for Nam",
    );

    i18n.setLocale("vi");
    expect(i18n.t("common.summary", { name: "Nam", count: 0 })).toBe(
      "Nam co khong co tin nhan nao",
    );
    expect(i18n.t("common.summary", { name: "Nam", count: 2 })).toBe(
      "Nam co 2 tin nhan",
    );
  });

  it("enforces strict compile-time types for interpolation and plural params", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages,
    });

    expectTypeOf(i18n.t("nav.home")).toEqualTypeOf<string>();

    // @ts-expect-error - missing required { name } param
    i18n.t("common.welcome");

    // @ts-expect-error - wrong param key
    i18n.t("common.welcome", { wrong: "Nam" });

    // @ts-expect-error - extra params on message without placeholders
    i18n.t("nav.home", { extra: "nope" });

    // @ts-expect-error - count must be number for plural
    i18n.t("common.files", { count: "2" });

    // @ts-expect-error - missing nested { user } param
    i18n.t("common.nestedVar", { count: 2 });

    // wordBranch should ONLY require { count: number }, NOT { item }
    expect(i18n.t("common.wordBranch", { count: 1 })).toBe("item");
  });

  it("returns the key when the translation is missing", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages,
    });

    expect(i18n.t("profile.missing" as never)).toBe("profile.missing");
  });

  it("calls subscribers when setLocale runs", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages,
    });
    const listener = vi.fn();

    i18n.subscribe(listener);
    i18n.setLocale("vi");

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("works with imported JSON message files", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: jsonMessages,
    });

    expect(i18n.t("common.hello")).toBe("Hello from JSON");

    i18n.setLocale("vi");

    expect(i18n.t("common.hello")).toBe("Xin chao tu JSON");
  });

  it("works with one JSON file per locale", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: defineMessages({
        en: enJson,
        vi: viJson,
      }),
    });

    expect(i18n.t("common.hello")).toBe("Hello from en.json");

    i18n.setLocale("vi");

    expect(i18n.t("auth.signIn")).toBe("Dang nhap");
  });

  it("works with one TS file per locale", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: defineMessages({
        en: enTs,
        vi: viTs,
      }),
    });

    expect(i18n.t("common.hello")).toBe("Hello from en.ts");

    i18n.setLocale("vi");

    expect(i18n.t("auth.signIn")).toBe("Dang nhap");
  });
});

describe("async loaders", () => {
  it("lazily loads locales on setLocale and caches the result", async () => {
    const viLoader = vi.fn(async () => ({
      default: defineLocale({
        nav: { home: "Trang chu" },
      }),
    }));

    const i18n = createI18n({
      defaultLocale: "en",
      fallbackLocale: "en",
      messages: defineMessages({
        en: defineLocale({
          nav: { home: "Home" },
        }),
      }),
      loaders: {
        vi: viLoader,
      },
    });

    expect(i18n.getLocales()).toEqual(["en", "vi"]);
    expect(i18n.isLoading()).toBe(false);

    const promise = i18n.setLocale("vi");
    expect(i18n.isLoading()).toBe(true);
    await promise;

    expect(i18n.isLoading()).toBe(false);
    expect(i18n.getLocale()).toBe("vi");
    expect(i18n.t("nav.home")).toBe("Trang chu");
    expect(viLoader).toHaveBeenCalledTimes(1);

    // Switching back and forth uses the cache
    await i18n.setLocale("en");
    await i18n.setLocale("vi");
    expect(viLoader).toHaveBeenCalledTimes(1);
  });

  it("handles race conditions so the latest requested locale wins", async () => {
    let resolveVi!: (value: { nav: { home: string } }) => void;
    let resolveJa!: (value: { nav: { home: string } }) => void;

    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: { nav: { home: "Home" } },
      },
      loaders: {
        vi: () =>
          new Promise<{ nav: { home: string } }>((r) => {
            resolveVi = r;
          }),
        ja: () =>
          new Promise<{ nav: { home: string } }>((r) => {
            resolveJa = r;
          }),
      },
    });

    const p1 = i18n.setLocale("vi");
    const p2 = i18n.setLocale("ja");

    // ja resolves first, then vi resolves late
    resolveJa({ nav: { home: "ホーム" } });
    await p2;
    expect(i18n.getLocale()).toBe("ja");

    resolveVi({ nav: { home: "Trang chu" } });
    await p1;
    // Latest request (ja) must remain active
    expect(i18n.getLocale()).toBe("ja");
    expect(i18n.t("nav.home")).toBe("ホーム");
  });
});

describe("SSR-safe persistence", () => {
  it("always starts with defaultLocale and restores localStorage only on hydrate()", async () => {
    const store = new Map<string, string>([["app_locale", "vi"]]);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    });

    const i18n = createI18n({
      defaultLocale: "en",
      persist: { key: "app_locale" },
      messages: {
        en: { nav: { home: "Home" } },
      },
      loaders: {
        vi: async () => ({ nav: { home: "Trang chu" } }),
      },
    });

    // Initial state MUST match defaultLocale for SSR hydration parity
    expect(i18n.getLocale()).toBe("en");
    expect(i18n.getSnapshot()).toBe(i18n.getServerSnapshot());

    await i18n.hydrate();

    expect(i18n.getLocale()).toBe("vi");
    expect(i18n.t("nav.home")).toBe("Trang chu");
  });

  it("exposes React hook with SSR-safe server snapshot", () => {
    const useI18n = createReactI18n({
      defaultLocale: "en",
      persist: true,
      messages: {
        en: { nav: { home: "Home" } },
        vi: { nav: { home: "Trang chu" } },
      },
    });

    expect(useI18n.getLocale()).toBe("en");
    expect(useI18n.getServerSnapshot()).toBe("en:0:0");
  });

  it("detects browser locale on hydrate() when detectBrowserLocale is enabled", async () => {
    vi.stubGlobal("navigator", {
      languages: ["vi-VN", "en-US"],
      language: "vi-VN",
    });

    const i18n = createI18n({
      defaultLocale: "en",
      detectBrowserLocale: true,
      messages: {
        en: { nav: { home: "Home" } },
      },
      loaders: {
        vi: async () => ({ nav: { home: "Trang chu" } }),
      },
    });

    expect(i18n.getLocale()).toBe("en");
    await i18n.hydrate();
    expect(i18n.getLocale()).toBe("vi");
    expect(i18n.t("nav.home")).toBe("Trang chu");
  });
});

describe("escaped braces, formatters, and locale schema parity", () => {
  it("renders {{var}} literally without requiring params", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: {
          docs: {
            syntax: "Use {{name}} and {{count}} for interpolation",
            mixed: "Hi {user}, write {{name}} in templates",
          },
        },
      },
    });

    expect(i18n.t("docs.syntax")).toBe(
      "Use {name} and {count} for interpolation",
    );
    expect(i18n.t("docs.mixed", { user: "Nam" })).toBe(
      "Hi Nam, write {name} in templates",
    );

    // @ts-expect-error - docs.syntax has only escaped braces so takes no params
    i18n.t("docs.syntax", { name: "Nam" });

    // @ts-expect-error - docs.mixed only requires { user }, not { name }
    i18n.t("docs.mixed", { user: "Nam", name: "extra" });
  });

  it("formats numbers and dates using active locale and default timeZone", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      timeZone: "UTC",
      messages: {
        en: { ok: "OK" },
        vi: { ok: "OK" },
      },
    });

    expect(i18n.formatNumber(1234567)).toBe("1,234,567");
    expect(
      i18n.formatDate(new Date("2026-01-15T20:00:00Z"), {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
    ).toBe("Jan 15, 2026");

    // Explicit timeZone option overrides config.timeZone
    expect(
      i18n.formatDate(new Date("2026-01-15T20:00:00Z"), {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "Asia/Ho_Chi_Minh",
      }),
    ).toBe("Jan 16, 2026");

    i18n.setLocale("vi");
    expect(i18n.formatNumber(1234567)).toBe("1.234.567");
  });

  it("formats currency separately from locale, including compact notation", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: { ok: "OK" },
        vi: { ok: "OK" },
      },
    });

    expect(i18n.formatCurrency(49.5, "USD")).toBe("$49.50");
    expect(i18n.formatCurrency(1299000, "VND")).toMatch(/1,299,000/);
    expect(
      i18n.formatCurrency(1200000, "USD", { notation: "compact" }),
    ).toMatch(/1\.2M/);

    i18n.setLocale("vi");
    // Vietnamese user viewing USD or VND currency
    const vnd = i18n.formatCurrency(1299000, "VND");
    expect(vnd).toContain("1.299.000");
    expect(i18n.formatCurrency(49.5, "USD")).toContain("49,50");
    expect(
      i18n.formatCurrency(1500000, "VND", { notation: "compact" }),
    ).toMatch(/1,5/);
  });

  it("formats relative time, lists, and display names", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: { ok: "OK" },
        vi: { ok: "OK" },
        ja: { ok: "OK" },
      },
    });

    expect(i18n.formatRelativeTime(-2, "hour")).toBe("2 hours ago");
    expect(i18n.formatRelativeTime(-1, "day", { numeric: "auto" })).toBe(
      "yesterday",
    );
    expect(i18n.formatList(["A", "B", "C"])).toBe("A, B, and C");
    expect(i18n.formatDisplayName("vi")).toBe("Vietnamese");
    expect(i18n.formatDisplayName("JP", { type: "region" })).toBe("Japan");

    i18n.setLocale("vi");
    expect(i18n.formatRelativeTime(-3, "day")).toContain("3 ngày trước");
    expect(i18n.formatList(["A", "B", "C"])).toBe("A, B và C");
    expect(i18n.formatDisplayName("ja")).toContain("Nhật");

    i18n.setLocale("ja");
    expect(i18n.formatRelativeTime(-2, "hour")).toBe("2 時間前");
  });

  it("caches Intl formatter instances across repeated calls", () => {
    const spy = vi.spyOn(Intl, "NumberFormat");
    const i18n = createI18n({
      defaultLocale: "en",
      messages: { en: { ok: "OK" } },
    });

    // Use a unique option combination so earlier tests haven't populated it
    i18n.formatCurrency(100, "GBP", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    i18n.formatCurrency(200, "GBP", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("enforces locale key parity via createLocale and LocaleSchema", () => {
    const en = defineLocale({
      nav: { home: "Home", about: "About" },
    });

    const vi = createLocale<typeof en>()({
      nav: { home: "Trang chu", about: "Gioi thieu" },
    });

    const fr = defineLocale({
      nav: { home: "Accueil", about: "A propos" },
    } satisfies LocaleSchema<typeof en>);

    // @ts-expect-error - missing `about` key
    createLocale<typeof en>()({ nav: { home: "Incomplete" } });

    const i18n = createI18n({
      defaultLocale: "en",
      messages: defineMessages({ en, vi, fr }),
    });

    expect(i18n.t("nav.about")).toBe("About");
    i18n.setLocale("vi");
    expect(i18n.t("nav.about")).toBe("Gioi thieu");
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "../src";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("interpolation edge cases", () => {
  it("formats primitive and nested values, repetitions, and missing values", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: {
          primitive: "{name}: {count}; active={active}",
          nested: "{user.name} has {user.balance} credits for {user.name}",
          object: "Value: {value}",
        },
      },
    });

    expect(
      i18n.t("primitive", { name: "Ada", count: 3, active: false }),
    ).toBe("Ada: 3; active=false");
    expect(
      i18n.t("nested", { user: { name: "Ada", balance: 7 } }),
    ).toBe("Ada has 7 credits for Ada");
    expect(i18n.t("object", { value: { nested: "not scalar" } })).toBe(
      "Value: {value}",
    );

    const incomplete = {
      en: { value: "{name}/{missing}" },
    } as const;
    const incompleteI18n = createI18n({
      defaultLocale: "en",
      messages: incomplete,
    });
    expect(
      incompleteI18n.t("value", { name: "Ada", missing: undefined } as never),
    ).toBe("Ada/{missing}");
    expect(
      incompleteI18n.t("value", { name: "Ada", missing: null } as never),
    ).toBe("Ada/{missing}");
  });

  it("keeps doubled braces literal around normal placeholders", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: { en: { text: "{{user.name}} says {user.name}" } },
    });

    expect(i18n.t("text", { user: { name: "Ada" } })).toBe(
      "{user.name} says Ada",
    );
  });
});

describe("plural selection", () => {
  it("uses exact matches, locale categories, and other fallbacks", () => {
    const plural =
      "{count, plural, =0 {exact zero} =1 {exact one} zero {zero} one {one} two {two} few {few} many {many} other {other}}";
    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: {
          categories: plural,
          partial: "{count, plural, one {one} other {other}}",
          noOther: "{count, plural, one {one}}",
        },
        ar: {
          categories: plural,
          partial: "{count, plural, two {two} other {other}}",
          noOther: "{count, plural, one {one}}",
        },
      },
    });

    expect(i18n.t("categories", { count: 0 })).toBe("exact zero");
    expect(i18n.t("categories", { count: 1 })).toBe("exact one");
    expect(i18n.t("categories", { count: -5 })).toBe("other");
    expect(i18n.t("categories", { count: 1.5 })).toBe("other");
    expect(i18n.t("partial", { count: 2 })).toBe("other");
    expect(i18n.t("noOther", { count: 2 })).toBe("");

    i18n.setLocale("ar");
    expect(i18n.t("categories", { count: 2 })).toBe("two");
    expect(i18n.t("categories", { count: 3 })).toBe("few");
    expect(i18n.t("categories", { count: 11 })).toBe("many");
    expect(i18n.t("categories", { count: 101 })).toBe("other");
  });

  it("supports nested plural controls and protects branch lookup keys", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: {
          nested:
            "{cart.count, plural, one {# item for {user.name}} other {# items for {user.name}}}",
          normal: "{count, plural, other {# items}}",
        },
      },
    });

    expect(
      i18n.t("nested", { cart: { count: 1 }, user: { name: "Ada" } }),
    ).toBe("1 item for Ada");
    expect(
      i18n.t("nested", { cart: { count: 4 }, user: { name: "Ada" } }),
    ).toBe("4 items for Ada");
    expect(i18n.t("normal", { count: 2 })).toBe("2 items");
  });

  it("handles placeholders and escaped braces inside plural branches consistently", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: {
          bracedVar: "{count, plural, one {{name}} other {#}}",
          twoVars:
            "{count, plural, =0 {none for {x}} one {{a} and {b}} other {# for {y}}}",
          escaped: "{count, plural, one {use {{foo}}} other {#}}",
          mixed: "{count, plural, one {hi {a} and {{foo}}} other {#}}",
        },
      },
    });

    expect(i18n.t("bracedVar", { count: 1, name: "Ada" })).toBe("Ada");
    expect(i18n.t("bracedVar", { count: 2, name: "Ada" })).toBe("2");
    expect(
      i18n.t("twoVars", { count: 1, x: "x", a: "Ada", b: "Grace", y: "y" }),
    ).toBe("Ada and Grace");
    expect(i18n.t("escaped", { count: 1 })).toBe("use {foo}");
    expect(i18n.t("mixed", { count: 1, a: "Ada" })).toBe("hi Ada and {foo}");
  });
});

describe("locale loading and retry behavior", () => {
  function createDeferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it("deduplicates concurrent preload and switch requests", async () => {
    const deferred = createDeferred<{ greeting: string }>();
    const loader = vi.fn(() => deferred.promise);
    const i18n = createI18n({
      defaultLocale: "en",
      messages: { en: { greeting: "Hello" } },
      loaders: { vi: loader },
    });

    const preloadA = i18n.loadLocale("vi");
    const preloadB = i18n.loadLocale("vi");
    const switchLocale = i18n.setLocale("vi");
    expect(loader).toHaveBeenCalledTimes(1);
    deferred.resolve({ greeting: "Xin chao" });
    await Promise.all([preloadA, preloadB, switchLocale]);

    expect(i18n.getLocale()).toBe("vi");
    expect(i18n.t("greeting")).toBe("Xin chao");
    expect(i18n.isLoading()).toBe(false);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("keeps preloading separate from locale switching", async () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: { en: { greeting: "Hello" } },
      loaders: { vi: async () => ({ greeting: "Xin chao" }) },
    });

    await i18n.loadLocale("vi");
    expect(i18n.getLocale()).toBe("en");
    expect(i18n.isLoading()).toBe(false);
    expect(i18n.t("greeting")).toBe("Hello");

    await i18n.setLocale("vi");
    expect(i18n.t("greeting")).toBe("Xin chao");
  });

  it("retries rejected loaders and rejects malformed message data", async () => {
    let attempts = 0;
    const i18n = createI18n({
      defaultLocale: "en",
      messages: { en: { greeting: "Hello" } },
      loaders: {
        vi: async () => {
          attempts += 1;
          if (attempts === 1) throw new Error("temporary failure");
          return { greeting: "Xin chao" };
        },
        bad: async () => null as never,
      },
    });

    await expect(i18n.setLocale("vi")).rejects.toThrow("temporary failure");
    expect(i18n.getLocale()).toBe("en");
    expect(i18n.isLoading()).toBe(false);

    await i18n.setLocale("vi");
    expect(attempts).toBe(2);
    expect(i18n.getLocale()).toBe("vi");
    await expect(i18n.loadLocale("bad")).rejects.toThrow(
      'Locale loader for "bad" did not return a message object.',
    );
  });

  it("does not mistake inherited property names for configured locales", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: { en: { greeting: "Hello" } },
    });

    i18n.setLocale("constructor" as never);
    expect(i18n.getLocale()).toBe("en");
    expect(i18n.getLocales()).toEqual(["en"]);
  });

  it("only notifies subscribers when the visible locale or loading state changes", async () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: { greeting: "Hello" },
        vi: { greeting: "Xin chao" },
      },
    });
    const listener = vi.fn();
    const unsubscribe = i18n.subscribe(listener);

    await i18n.setLocale("en");
    expect(listener).not.toHaveBeenCalled();
    await i18n.setLocale("vi");
    await i18n.setLocale("vi");
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    await i18n.setLocale("en");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("persistence and SSR safety", () => {
  it("creates and hydrates without a browser global", async () => {
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("navigator", undefined);

    const i18n = createI18n({
      defaultLocale: "en",
      persist: true,
      detectBrowserLocale: true,
      messages: { en: { greeting: "Hello" } },
    });

    expect(i18n.t("greeting")).toBe("Hello");
    await expect(i18n.hydrate()).resolves.toBeUndefined();
    expect(i18n.getLocale()).toBe("en");
  });

  it("ignores invalid stored locale and falls back to browser detection", async () => {
    vi.stubGlobal("window", {
      localStorage: { getItem: () => "not-configured", setItem: vi.fn() },
    });
    vi.stubGlobal("navigator", { languages: ["vi-VN"], language: "vi-VN" });

    const i18n = createI18n({
      defaultLocale: "en",
      persist: true,
      detectBrowserLocale: true,
      messages: {
        en: { greeting: "Hello" },
        vi: { greeting: "Xin chao" },
      },
    });

    await i18n.hydrate();
    expect(i18n.getLocale()).toBe("vi");
  });

  it("tolerates blocked storage and retries failed stored-locale hydration", async () => {
    const getItem = vi.fn(() => "vi");
    const setItem = vi.fn(() => {
      throw new Error("storage is blocked");
    });
    vi.stubGlobal("window", {
      localStorage: { getItem, setItem },
    });

    let attempts = 0;
    const i18n = createI18n({
      defaultLocale: "en",
      persist: true,
      messages: { en: { greeting: "Hello" } },
      loaders: {
        vi: async () => {
          attempts += 1;
          if (attempts === 1) throw new Error("chunk failed");
          return { greeting: "Xin chao" };
        },
      },
    });

    await expect(i18n.hydrate()).rejects.toThrow("chunk failed");
    expect(i18n.getLocale()).toBe("en");
    await i18n.hydrate();
    expect(i18n.getLocale()).toBe("vi");
    await expect(i18n.setLocale("en")).resolves.toBeUndefined();
    expect(setItem).toHaveBeenCalledWith("transle_locale", "en");
    expect(getItem).toHaveBeenCalledTimes(2);
  });

  it("tolerates a localStorage getter that throws", async () => {
    const blockedWindow = {};
    Object.defineProperty(blockedWindow, "localStorage", {
      get() {
        throw new Error("storage access denied");
      },
    });
    vi.stubGlobal("window", blockedWindow);

    const i18n = createI18n({
      defaultLocale: "en",
      persist: true,
      messages: {
        en: { greeting: "Hello" },
        vi: { greeting: "Xin chao" },
      },
    });

    await expect(i18n.hydrate()).resolves.toBeUndefined();
    await expect(i18n.setLocale("vi")).resolves.toBeUndefined();
    expect(i18n.getLocale()).toBe("vi");
  });

  it("shares one in-flight hydration operation", async () => {
    const deferred = createDeferredHydration();
    vi.stubGlobal("window", {
      localStorage: { getItem: () => "vi", setItem: vi.fn() },
    });

    const loader = vi.fn(() => deferred.promise);
    const i18n = createI18n({
      defaultLocale: "en",
      persist: true,
      messages: { en: { greeting: "Hello" } },
      loaders: { vi: loader },
    });

    const first = i18n.hydrate();
    const second = i18n.hydrate();
    await Promise.resolve();
    expect(loader).toHaveBeenCalledTimes(1);
    deferred.resolve({ greeting: "Xin chao" });
    await Promise.all([first, second]);
    expect(i18n.getLocale()).toBe("vi");
  });
});

function createDeferredHydration() {
  let resolve!: (value: { greeting: string }) => void;
  const promise = new Promise<{ greeting: string }>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("Intl formatting error behavior", () => {
  it("preserves native invalid-input errors instead of returning misleading text", () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages: { en: { ok: "OK" } },
    });

    expect(() => i18n.formatNumber(1, { style: "currency" })).toThrow();
    expect(() => i18n.formatCurrency(1, "not-a-currency")).toThrow();
    expect(() => i18n.formatDate("not a date")).toThrow(RangeError);
    expect(() => i18n.formatDate(new Date(Number.NaN))).toThrow(RangeError);
    expect(() => i18n.formatRelativeTime(1, "not-a-unit" as never)).toThrow();
    expect(() => i18n.formatList(["a"], { style: "not-a-style" as never })).toThrow();

    const invalidLocale = createI18n({
      defaultLocale: "not a locale",
      messages: {
        "not a locale": {
          items: "{count, plural, one {one} other {other}}",
        },
      },
    });
    expect(() => invalidLocale.t("items", { count: 1 })).toThrow(RangeError);
  });
});

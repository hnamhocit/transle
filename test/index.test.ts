import { describe, expect, it, vi } from "vitest";
import { createI18n } from "../src";

const messages = {
  en: {
    nav: {
      home: "Home",
    },
    common: {
      welcome: "Hello {name}",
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
    },
    profile: {},
  },
} as const;

describe("createI18n", () => {
  it('returns the correct string for t("nav.home")', () => {
    const i18n = createI18n({
      defaultLocale: "en",
      messages,
    });

    expect(i18n.t("nav.home")).toBe("Home");
  });

  it("changes locale with setLocale", () => {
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
});

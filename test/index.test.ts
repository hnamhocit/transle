import { describe, expect, it, vi } from "vitest";
import { createI18n, defineMessages } from "../src";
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

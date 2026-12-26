// @vitest-environment jsdom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createI18n } from "../src/react";

let root: ReturnType<typeof createRoot> | undefined;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(async () => {
  if (root) {
    await act(async () => root?.unmount());
    root = undefined;
  }
  window.localStorage.clear();
});

describe("React client integration", () => {
  it("rerenders after locale changes under Strict Mode", async () => {
    const useI18n = createI18n({
      defaultLocale: "en",
      messages: {
        en: { greeting: "Hello" },
        vi: { greeting: "Xin chao" },
      },
    });
    const container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);

    function Greeting() {
      const i18n = useI18n();
      return createElement("p", null, i18n.t("greeting"));
    }

    await act(async () => {
      root?.render(createElement(StrictMode, null, createElement(Greeting)));
    });
    expect(container.textContent).toBe("Hello");

    await act(async () => {
      await useI18n.setLocale("vi");
    });
    expect(container.textContent).toBe("Xin chao");

    await act(async () => root?.unmount());
    root = undefined;
    container.remove();
  });

  it("restores persisted locale after the default first render", async () => {
    window.localStorage.setItem("transle_locale", "vi");
    const useI18n = createI18n({
      defaultLocale: "en",
      persist: true,
      messages: { en: { greeting: "Hello" } },
      loaders: {
        vi: async () => ({ greeting: "Xin chao" }),
      },
    });

    const container = document.createElement("div");
    root = createRoot(container);
    const renderedGreetings: string[] = [];

    function Greeting() {
      const i18n = useI18n();
      const greeting = i18n.t("greeting");
      renderedGreetings.push(greeting);
      return createElement("p", null, greeting);
    }

    await act(async () => {
      root?.render(createElement(StrictMode, null, createElement(Greeting)));
    });
    expect(container.textContent).toBe("Xin chao");
    expect(useI18n.getLocale()).toBe("vi");
    expect(renderedGreetings).toContain("Hello");
    container.remove();
  });
});

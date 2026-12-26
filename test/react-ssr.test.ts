import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createI18n } from "../src/react";

describe("React server rendering", () => {
  it("uses the default locale without accessing browser persistence", () => {
    const useI18n = createI18n({
      defaultLocale: "en",
      persist: true,
      detectBrowserLocale: true,
      messages: {
        en: { greeting: "Hello" },
        vi: { greeting: "Xin chao" },
      },
    });

    function Greeting() {
      const i18n = useI18n();
      return createElement("p", null, i18n.t("greeting"));
    }

    expect(renderToString(createElement(Greeting))).toBe("<p>Hello</p>");
    expect(useI18n.getServerSnapshot()).toBe("en:0:0");
  });
});

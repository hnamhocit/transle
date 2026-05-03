// src/i18n/messages.ts
export const messages = {
  en: {
    common: {
      hello: "Hello {name}",
      files: "{count, plural, one {# file} other {# files}}",
    },
    nav: {
      home: "Home",
      projects: "Projects",
    },
  },
  vi: {
    common: {
      hello: "Xin chào {name}",
      files: "{count, plural, one {# tệp} other {# tệp}}",
    },
    nav: {
      home: "Trang chủ",
      projects: "Dự án",
    },
  },
} as const;

import { createI18n, createLocale, defineLocale } from "../src";
import { createI18n as createReactI18n } from "../src/react";

const en = defineLocale({
  empty: "",
  plain: "Welcome",
  greeting: "Hello {name}, again {name}",
  boolean: "Enabled: {enabled}",
  nested: "{user.name} has {user.account.balance} credits",
  nestedSameParent: "{a.b} and {a.c}",
  nestedPlural:
    "{cart.count, plural, =0 {No items for {user.name}} one {# item for {user.name}} other {# items for {user.name}}}",
  plural: "{count, plural, =0 {none} one {# item} other {# items}}",
  pluralBracedVar: "{count, plural, one {{name}} other {#}}",
  pluralTwoVarsInBranch:
    "{count, plural, =0 {none for {x}} one {{a} and {b}} other {# for {y}}}",
  pluralWithEscaped: "{count, plural, one {use {{foo}}} other {#}}",
  pluralWithVarAndEscaped:
    "{count, plural, one {hi {a} and {{foo}}} other {#}}",
  twoPlurals:
    "{a, plural, one {# cat} other {# cats}} and {b, plural, one {# dog} other {# dogs}}",
  pluralThenText: "{count, plural, one {# item} other {# items}} for {owner}",
  escaped: "Write {{name}} literally",
  union: "{left}" as "{left}" | "{right}",
  dynamic: "A dynamic message" as string,
});

const i18n = createI18n({ defaultLocale: "en", messages: { en } });

i18n.t("empty");
i18n.t("plain");
i18n.t("greeting", { name: "Ada" });
i18n.t("boolean", { enabled: false });
i18n.t("nested", { user: { name: "Ada", account: { balance: 12 } } });
i18n.t("nestedSameParent", { a: { b: "x", c: "y" } });
i18n.t("nestedPlural", {
  cart: { count: 2 },
  user: { name: "Ada" },
});
i18n.t("plural", { count: 1 });
i18n.t("pluralBracedVar", { count: 1, name: "Ada" });
i18n.t("pluralTwoVarsInBranch", { count: 1, x: "x", a: "a", b: "b", y: "y" });
i18n.t("pluralWithEscaped", { count: 1 });
i18n.t("pluralWithVarAndEscaped", { count: 1, a: "a" });
i18n.t("twoPlurals", { a: 1, b: 2 });
i18n.t("pluralThenText", { count: 1, owner: "Ada" });
i18n.t("escaped");
i18n.t("union", { left: "left", right: "right" });
i18n.t("dynamic");
i18n.t("dynamic", { arbitrary: 1 });

// @ts-expect-error unknown translation key
i18n.t("not.a.key");
// @ts-expect-error interpolation is required
i18n.t("greeting");
// @ts-expect-error missing a required interpolation
i18n.t("nested", { user: { name: "Ada" } });
// @ts-expect-error nested interpolation must be a scalar
i18n.t("nested", { user: { name: { first: "Ada" }, account: { balance: 12 } } });
i18n.t("nested", {
  user: {
    name: "Ada",
    account: {
      balance: 12,
      // @ts-expect-error nested parameter objects reject extra properties
      extra: true,
    },
  },
});
// @ts-expect-error plural count is numeric
i18n.t("plural", { count: "1" });
// @ts-expect-error placeholder at start of plural branch is required
i18n.t("pluralBracedVar", { count: 1 });
// @ts-expect-error both placeholders inside a plural branch are required
i18n.t("pluralTwoVarsInBranch", { count: 1, x: "x", y: "y" });
// @ts-expect-error escaped braces inside a plural branch do not require params
i18n.t("pluralWithEscaped", { count: 1, foo: "no" });
// @ts-expect-error variable before escaped braces in plural branch is required
i18n.t("pluralWithVarAndEscaped", { count: 1 });
// @ts-expect-error escaped braces in plural branch remain rejected as params
i18n.t("pluralWithVarAndEscaped", { count: 1, a: "a", foo: "no" });
// @ts-expect-error both plural params are required
i18n.t("twoPlurals", { a: 1 });
// @ts-expect-error trailing placeholder after plural is required
i18n.t("pluralThenText", { count: 1 });
// @ts-expect-error nested plural count is numeric
i18n.t("nestedPlural", { cart: { count: "2" }, user: { name: "Ada" } });
// @ts-expect-error extra keys are rejected for literal messages
i18n.t("greeting", { name: "Ada", extra: true });

const extraParams = { name: "Ada", extra: true };
// @ts-expect-error extra keys remain rejected for variables
i18n.t("greeting", extraParams);

// @ts-expect-error escaped placeholders do not require params
i18n.t("escaped", { name: "Ada" });
// @ts-expect-error an empty string does not accept params
i18n.t("empty", { extra: "no" });
// @ts-expect-error arrays are not supported as interpolation values
i18n.t("dynamic", { items: ["one", "two"] });
// @ts-expect-error a union message requires params valid for both variants
i18n.t("union", { left: "left" });

const vi = createLocale<typeof en>()({
  empty: "",
  plain: "Chao mung",
  greeting: "Xin chao {name}, lan nua {name}",
  boolean: "Dang bat: {enabled}",
  nested: "{user.name} co {user.account.balance} tin dung",
  nestedSameParent: "{a.b} va {a.c}",
  nestedPlural:
    "{cart.count, plural, =0 {Khong co muc cho {user.name}} one {# muc cho {user.name}} other {# muc cho {user.name}}}",
  plural: "{count, plural, =0 {khong co} one {# muc} other {# muc}}",
  pluralBracedVar: "{count, plural, one {{name}} other {#}}",
  pluralTwoVarsInBranch:
    "{count, plural, =0 {khong cho {x}} one {{a} va {b}} other {# cho {y}}}",
  pluralWithEscaped: "{count, plural, one {dung {{foo}}} other {#}}",
  pluralWithVarAndEscaped:
    "{count, plural, one {chao {a} va {{foo}}} other {#}}",
  twoPlurals:
    "{a, plural, one {# meo} other {# meo}} va {b, plural, one {# cho} other {# cho}}",
  pluralThenText: "{count, plural, one {# muc} other {# muc}} cho {owner}",
  escaped: "Viet {{name}} theo nghia den",
  union: "{left}",
  dynamic: "Tin nhan dong",
});

createI18n({ defaultLocale: "en", messages: { en, vi } });

const { nested: _nested, ...withoutNested } = vi;
// @ts-expect-error a required schema key is missing
createLocale<typeof en>()(withoutNested);
// @ts-expect-error extra keys are rejected recursively
createLocale<typeof en>()({ ...vi, nested: "ok", extra: "no" });
// @ts-expect-error extra nested keys are rejected
createLocale<typeof en>()({ ...vi, nested: "ok", user: { name: "Ada" } });

const nestedSchema = defineLocale({
  page: { title: "Title", buttons: { save: "Save" } },
});
createLocale<typeof nestedSchema>()({
  page: {
    title: "Titre",
    buttons: {
      save: "Enregistrer",
      // @ts-expect-error an extra key inside a nested locale object is rejected
      cancel: "Annuler",
    },
  },
});

const fallbackI18n = createI18n({
  defaultLocale: "en",
  fallbackLocale: "fr",
  messages: {
    en: { greeting: "Hello {name}" },
    fr: { fallback: "Secours {id}" },
  },
  loaders: {
    vi: async () => ({ greeting: "Xin chao {name}" }),
  },
});

fallbackI18n.t("fallback", { id: 1 });
fallbackI18n.setLocale("vi");
// @ts-expect-error fallback locale message requires its own interpolation
fallbackI18n.t("fallback");
// @ts-expect-error loader locale is valid, but not a translation key
fallbackI18n.t("vi");
// @ts-expect-error locale names must be configured
fallbackI18n.setLocale("ja");

const useReactI18n = createReactI18n({
  defaultLocale: "en",
  messages: {
    en: {
      greeting: "Hello {name}",
      pluralBracedVar: "{count, plural, one {{name}} other {#}}",
    },
  },
});

useReactI18n.t("greeting", { name: "Ada" });
export function ReactTypeCheck() {
  const reactI18n = useReactI18n();
  reactI18n.t("pluralBracedVar", { count: 1, name: "Ada" });
  // @ts-expect-error React hook preserves unknown-key errors
  reactI18n.t("missing");
  // @ts-expect-error React hook preserves required plural-branch param errors
  reactI18n.t("pluralBracedVar", { count: 1 });
}

createLocale<typeof nestedSchema>()({
  // @ts-expect-error missing nested key inside locale schema is rejected
  page: {
    title: "Titre",
  },
});

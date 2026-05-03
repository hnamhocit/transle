import { useSyncExternalStore } from "react";
import {
  createI18n as createCoreI18n,
  type CreateI18nConfig,
  type I18nInstance,
  type LocaleOf,
  type Messages,
} from "./index";

export type I18nHook<
  TMessages extends Messages,
  TDefaultLocale extends LocaleOf<TMessages>,
> = (() => I18nInstance<TMessages, TDefaultLocale>) &
  I18nInstance<TMessages, TDefaultLocale>;

export function createI18n<
  const TMessages extends Messages,
  const TDefaultLocale extends LocaleOf<TMessages>,
>(
  config: CreateI18nConfig<TMessages, TDefaultLocale>,
): I18nHook<TMessages, TDefaultLocale> {
  const i18n = createCoreI18n(config);

  function useI18n() {
    useSyncExternalStore(i18n.subscribe, i18n.getLocale, i18n.getLocale);

    return i18n;
  }

  Object.assign(useI18n, i18n);

  return useI18n as I18nHook<TMessages, TDefaultLocale>;
}

import { useEffect, useSyncExternalStore } from "react";
import {
  createI18n as createCoreI18n,
  type CreateI18nConfig,
  type I18nInstance,
  type LocaleLoader,
  type LocaleLoaders,
  type Messages,
} from "./index";

export type I18nHook<
  TMessages extends Messages,
  TDefaultLocale extends keyof TMessages & string,
  TLoaders extends LocaleLoaders = Record<never, LocaleLoader>,
  TFallbackLocale extends (keyof TMessages & string) | undefined = undefined,
> = (() => I18nInstance<
  TMessages,
  TDefaultLocale,
  TLoaders,
  TFallbackLocale
>) &
  I18nInstance<TMessages, TDefaultLocale, TLoaders, TFallbackLocale>;

export function createI18n<
  const TMessages extends Messages,
  const TDefaultLocale extends keyof TMessages & string,
  const TLoaders extends LocaleLoaders = Record<never, LocaleLoader>,
  const TFallbackLocale extends (keyof TMessages & string) | undefined = undefined,
>(
  config: CreateI18nConfig<
    TMessages,
    TDefaultLocale,
    TLoaders,
    TFallbackLocale
  >,
): I18nHook<TMessages, TDefaultLocale, TLoaders, TFallbackLocale> {
  const i18n = createCoreI18n(config);

  function useI18n() {
    useSyncExternalStore(
      i18n.subscribe,
      i18n.getSnapshot,
      i18n.getServerSnapshot,
    );

    useEffect(() => {
      void i18n.hydrate().catch((error: unknown) => {
        console.error("[transle] Automatic locale hydration failed.", error);
      });
    }, []);

    return i18n;
  }

  Object.assign(useI18n, i18n);

  return useI18n as I18nHook<
    TMessages,
    TDefaultLocale,
    TLoaders,
    TFallbackLocale
  >;
}

export type MessageTree = {
  [key: string]: string | MessageTree;
};

export type Messages = Record<string, MessageTree>;

export type LocaleOf<TMessages extends Messages> = keyof TMessages & string;

export type DotKeys<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends Record<string, unknown>
      ? `${K}.${DotKeys<T[K]>}`
      : never;
}[keyof T & string];

export type InterpolationValue = string | number | boolean | null | undefined;

export type InterpolationParams = Record<string, InterpolationValue>;

export type I18nListener = () => void;

export interface CreateI18nConfig<
  TMessages extends Messages,
  TDefaultLocale extends LocaleOf<TMessages>,
> {
  defaultLocale: TDefaultLocale;
  fallbackLocale?: LocaleOf<TMessages>;
  messages: TMessages;
  persist?:
    | boolean
    | {
        key?: string;
      };
  dev?: boolean;
}

export interface I18nInstance<
  TMessages extends Messages,
  TDefaultLocale extends LocaleOf<TMessages>,
> {
  t: (
    key: DotKeys<TMessages[TDefaultLocale]>,
    params?: InterpolationParams,
  ) => string;

  setLocale: (locale: LocaleOf<TMessages>) => void;
  getLocale: () => LocaleOf<TMessages>;
  getLocales: () => LocaleOf<TMessages>[];

  subscribe: (listener: I18nListener) => () => void;

  config: CreateI18nConfig<TMessages, TDefaultLocale>;
}

export function defineLocale<const TLocale extends MessageTree>(locale: TLocale) {
  return locale;
}

export function defineMessages<const TMessages extends Messages>(messages: TMessages) {
  return messages;
}

export function createI18n<
  const TMessages extends Messages,
  const TDefaultLocale extends LocaleOf<TMessages>,
>(
  config: {
    defaultLocale: TDefaultLocale;
    fallbackLocale?: LocaleOf<TMessages>;
    messages: TMessages;
    persist?:
      | boolean
      | {
          key?: string;
        };
    dev?: boolean;
  },
): I18nInstance<TMessages, TDefaultLocale> {
  type Locale = LocaleOf<TMessages>;
  type Key = DotKeys<TMessages[TDefaultLocale]>;

  const listeners = new Set<I18nListener>();

  const persistKey =
    typeof config.persist === "object"
      ? (config.persist.key ?? "transle_locale")
      : "transle_locale";

  let currentLocale: Locale = config.defaultLocale;

  if (canUseStorage() && config.persist) {
    const storedLocale = window.localStorage.getItem(
      persistKey,
    ) as Locale | null;

    if (storedLocale && storedLocale in config.messages) {
      currentLocale = storedLocale;
    }
  }

  function emit() {
    for (const listener of listeners) {
      listener();
    }
  }

  function subscribe(listener: I18nListener) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  function setLocale(locale: Locale) {
    if (!(locale in config.messages)) {
      if (config.dev) {
        console.warn(`[transle] Unknown locale "${locale}".`);
      }

      return;
    }

    currentLocale = locale;

    if (canUseStorage() && config.persist) {
      window.localStorage.setItem(persistKey, locale);
    }

    emit();
  }

  function getLocale() {
    return currentLocale;
  }

  function getLocales() {
    return Object.keys(config.messages) as Locale[];
  }

  function t(key: Key, params?: InterpolationParams) {
    const path = key as string;

    const currentValue = getByPath(config.messages[currentLocale], path);

    if (typeof currentValue === "string") {
      return interpolate(currentValue, params, path, config.dev);
    }

    if (config.fallbackLocale) {
      const fallbackValue = getByPath(
        config.messages[config.fallbackLocale],
        path,
      );

      if (typeof fallbackValue === "string") {
        if (config.dev) {
          console.warn(
            `[transle] Missing key "${path}" in locale "${currentLocale}", fallback to "${config.fallbackLocale}".`,
          );
        }

        return interpolate(fallbackValue, params, path, config.dev);
      }
    }

    if (config.dev) {
      console.warn(`[transle] Missing key "${path}".`);
    }

    return path;
  }

  return {
    t,
    setLocale,
    getLocale,
    getLocales,
    subscribe,
    config,
  };
}

function getByPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in acc) {
      return (acc as Record<string, unknown>)[key];
    }

    return undefined;
  }, obj);
}

function interpolate(
  message: string,
  params: InterpolationParams | undefined,
  key: string,
  dev?: boolean,
) {
  return message.replace(/\{(\w+)\}/g, (match, paramName: string) => {
    const value = params?.[paramName];

    if (value === undefined || value === null) {
      if (dev) {
        console.warn(
          `[transle] Missing interpolation param "{${paramName}}" for key "${key}".`,
        );
      }

      return match;
    }

    return String(value);
  });
}

function canUseStorage() {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

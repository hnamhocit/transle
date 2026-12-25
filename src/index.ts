export type MessageTree = {
  [key: string]: string | MessageTree;
};

export type Messages = Record<string, MessageTree>;

export type LocaleSchema<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends Record<string, unknown>
      ? LocaleSchema<T[K]>
      : never;
};

export type LocaleLoader = () => Promise<
  MessageTree | { default: MessageTree }
>;

export type LocaleLoaders = Record<string, LocaleLoader>;

export type LocaleOf<
  TMessages extends Messages,
  TLoaders extends LocaleLoaders = Record<never, LocaleLoader>,
> = (keyof TMessages & string) | (keyof TLoaders & string);

export type DotKeys<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends Record<string, unknown>
      ? `${K}.${DotKeys<T[K]>}`
      : never;
}[keyof T & string];

export type MessageAt<T, K extends string> =
  K extends `${infer Head}.${infer Tail}`
    ? Head extends keyof T
      ? MessageAt<T[Head], Tail>
      : never
    : K extends keyof T
      ? T[K]
      : never;

export type InterpolationValue = string | number;

export type InterpolationParams = Record<string, InterpolationValue>;

type TrimLeft<S extends string> = S extends
  | ` ${infer R}`
  | `\n${infer R}`
  | `\t${infer R}`
  ? TrimLeft<R>
  : S;

type TrimRight<S extends string> = S extends
  | `${infer R} `
  | `${infer R}\n`
  | `${infer R}\t`
  ? TrimRight<R>
  : S;

type Trim<S extends string> = TrimLeft<TrimRight<S>>;

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type IsValidParamName<S extends string> = S extends ""
  ? false
  : S extends `${Digit}${string}`
    ? false
    : S extends
          | `${string} ${string}`
          | `${string},${string}`
          | `${string}#${string}`
          | `${string}=${string}`
          | `${string}{${string}`
          | `${string}}${string}`
      ? false
      : true;

type StripEscapedBraces<S extends string> =
  S extends `${infer Before}{{${string}}}${infer After}`
    ? `${Before}${StripEscapedBraces<After>}`
    : S;

type ParseBranchContent<S extends string> =
  S extends `${infer BeforeClose}}${infer AfterClose}`
    ? BeforeClose extends `${string}{${infer VarName}`
      ? (IsValidParamName<Trim<VarName>> extends true
          ? { [K in Trim<VarName>]: InterpolationValue }
          : unknown) &
          ParseBranchContent<AfterClose>
      : ParsePluralBody<AfterClose>
    : unknown;

type ParsePluralBody<S extends string> =
  TrimLeft<S> extends `}${infer AfterPlural}`
    ? ParseMessage<AfterPlural>
    : TrimLeft<S> extends `${string}{${infer AfterBranchOpen}`
      ? ParseBranchContent<AfterBranchOpen>
      : unknown;

type ParseMessage<S extends string> =
  S extends `${string}{${infer AfterOpen}`
    ? AfterOpen extends `${infer Name}, plural,${infer Rest}`
      ? IsValidParamName<Trim<Name>> extends true
        ? { [K in Trim<Name>]: number } & ParsePluralBody<Rest>
        : AfterOpen extends `${infer VarName}}${infer Tail}`
          ? (IsValidParamName<Trim<VarName>> extends true
              ? { [K in Trim<VarName>]: InterpolationValue }
              : unknown) &
              ParseMessage<Tail>
          : unknown
      : AfterOpen extends `${infer VarName}}${infer Tail}`
        ? (IsValidParamName<Trim<VarName>> extends true
            ? { [K in Trim<VarName>]: InterpolationValue }
            : unknown) &
            ParseMessage<Tail>
        : unknown
    : unknown;

type Prettify<T> = { [K in keyof T]: T[K] } & {};

export type ParamsOf<TMessage> = [TMessage] extends [never]
  ? InterpolationParams
  : string extends TMessage
    ? InterpolationParams
    : TMessage extends string
      ? Prettify<ParseMessage<StripEscapedBraces<TMessage>>>
      : never;

export type TArgs<TMessage> = [TMessage] extends [never]
  ? [params?: InterpolationParams]
  : string extends TMessage
    ? [params?: InterpolationParams]
    : [keyof ParamsOf<TMessage>] extends [never]
      ? []
      : [params: ParamsOf<TMessage>];

export type I18nListener = () => void;

type ValidKeys<
  TMessages extends Messages,
  TDefaultLocale extends keyof TMessages & string,
  TFallbackLocale extends (keyof TMessages & string) | undefined = undefined,
> =
  | DotKeys<TMessages[TDefaultLocale]>
  | (TFallbackLocale extends keyof TMessages & string
      ? DotKeys<TMessages[TFallbackLocale]>
      : never);

type ResolveMessage<
  TMessages extends Messages,
  TDefaultLocale extends keyof TMessages & string,
  TFallbackLocale extends (keyof TMessages & string) | undefined,
  K extends string,
> = [MessageAt<TMessages[TDefaultLocale], K>] extends [never]
  ? TFallbackLocale extends keyof TMessages & string
    ? MessageAt<TMessages[TFallbackLocale], K>
    : never
  : MessageAt<TMessages[TDefaultLocale], K>;

export interface CreateI18nConfig<
  TMessages extends Messages,
  TDefaultLocale extends keyof TMessages & string,
  TLoaders extends LocaleLoaders = Record<never, LocaleLoader>,
  TFallbackLocale extends (keyof TMessages & string) | undefined = undefined,
> {
  defaultLocale: TDefaultLocale;
  fallbackLocale?: TFallbackLocale;
  messages: TMessages;
  loaders?: TLoaders;
  persist?:
    | boolean
    | {
        key?: string;
      };
  detectBrowserLocale?: boolean;
  timeZone?: string;
  dev?: boolean;
}

export interface I18nInstance<
  TMessages extends Messages,
  TDefaultLocale extends keyof TMessages & string,
  TLoaders extends LocaleLoaders = Record<never, LocaleLoader>,
  TFallbackLocale extends (keyof TMessages & string) | undefined = undefined,
> {
  t: <K extends ValidKeys<TMessages, TDefaultLocale, TFallbackLocale>>(
    key: K,
    ...args: TArgs<ResolveMessage<TMessages, TDefaultLocale, TFallbackLocale, K>>
  ) => string;

  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatCurrency: (
    value: number,
    currency: string,
    options?: Omit<Intl.NumberFormatOptions, "style" | "currency">,
  ) => string;
  formatDate: (
    value: Date | number | string,
    options?: Intl.DateTimeFormatOptions,
  ) => string;
  formatRelativeTime: (
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options?: Intl.RelativeTimeFormatOptions,
  ) => string;
  formatList: (
    values: Iterable<string>,
    options?: Intl.ListFormatOptions,
  ) => string;
  formatDisplayName: (
    code: string,
    options?: Intl.DisplayNamesOptions,
  ) => string;

  setLocale: (locale: LocaleOf<TMessages, TLoaders>) => Promise<void>;
  loadLocale: (locale: LocaleOf<TMessages, TLoaders>) => Promise<void>;
  hydrate: () => Promise<void>;
  getLocale: () => LocaleOf<TMessages, TLoaders>;
  getLocales: () => LocaleOf<TMessages, TLoaders>[];
  isLoading: () => boolean;

  subscribe: (listener: I18nListener) => () => void;

  /** @internal */
  getSnapshot: () => string;
  /** @internal */
  getServerSnapshot: () => string;

  config: CreateI18nConfig<
    TMessages,
    TDefaultLocale,
    TLoaders,
    TFallbackLocale
  >;
}

export function defineLocale<const TLocale extends MessageTree>(locale: TLocale) {
  return locale;
}

export function createLocale<TSchema extends MessageTree>() {
  return function defineTypedLocale<const TLocale extends LocaleSchema<TSchema>>(
    locale: TLocale,
  ) {
    return locale;
  };
}

export function defineMessages<const TMessages extends Messages>(
  messages: TMessages,
) {
  return messages;
}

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
): I18nInstance<TMessages, TDefaultLocale, TLoaders, TFallbackLocale> {
  type Locale = LocaleOf<TMessages, TLoaders>;
  type Key = ValidKeys<TMessages, TDefaultLocale, TFallbackLocale>;

  const listeners = new Set<I18nListener>();
  const loadedMessages: Record<string, MessageTree> = { ...config.messages };
  const loaders: Record<string, LocaleLoader> = { ...(config.loaders ?? {}) };
  const inFlight = new Map<string, Promise<MessageTree>>();

  const persistKey =
    typeof config.persist === "object"
      ? (config.persist.key ?? "transle_locale")
      : "transle_locale";

  let currentLocale: Locale = config.defaultLocale;
  let pendingLocale: Locale | null = null;
  let loadingCount = 0;
  let version = 0;
  let hydrated = false;

  const serverSnapshot = `${config.defaultLocale}:0:0`;
  let currentSnapshot = serverSnapshot;

  function updateSnapshot() {
    currentSnapshot = `${currentLocale}:${loadingCount > 0 ? 1 : 0}:${version}`;
  }

  function emit() {
    version += 1;
    updateSnapshot();
    for (const listener of listeners) {
      listener();
    }
  }

  function hasLocale(locale: string): locale is Locale {
    return locale in loadedMessages || locale in loaders;
  }

  function subscribe(listener: I18nListener) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  async function loadLocale(locale: Locale): Promise<void> {
    if (locale in loadedMessages) {
      return;
    }

    const loader = loaders[locale];
    if (!loader) {
      if (config.dev) {
        console.warn(`[transle] Unknown locale "${locale}".`);
      }
      return;
    }

    let promise = inFlight.get(locale);
    if (!promise) {
      promise = loader().then((mod) => {
        const tree =
          mod &&
          typeof mod === "object" &&
          "default" in mod &&
          mod.default &&
          typeof mod.default === "object"
            ? (mod.default as MessageTree)
            : (mod as MessageTree);
        loadedMessages[locale] = tree;
        return tree;
      });
      inFlight.set(locale, promise);
    }

    try {
      await promise;
    } finally {
      inFlight.delete(locale);
    }
  }

  function applyLocale(locale: Locale, shouldPersist: boolean): Promise<void> {
    if (!hasLocale(locale)) {
      if (config.dev) {
        console.warn(`[transle] Unknown locale "${locale}".`);
      }
      return Promise.resolve();
    }

    if (locale in loadedMessages) {
      pendingLocale = null;
      currentLocale = locale;

      if (shouldPersist && canUseStorage() && config.persist) {
        window.localStorage.setItem(persistKey, locale);
      }

      emit();
      return Promise.resolve();
    }

    pendingLocale = locale;
    loadingCount += 1;
    emit();

    return loadLocale(locale)
      .then(() => {
        loadingCount = Math.max(0, loadingCount - 1);
        if (pendingLocale === locale) {
          pendingLocale = null;
          currentLocale = locale;

          if (shouldPersist && canUseStorage() && config.persist) {
            window.localStorage.setItem(persistKey, locale);
          }
        }
        emit();
      })
      .catch((error) => {
        loadingCount = Math.max(0, loadingCount - 1);
        if (pendingLocale === locale) {
          pendingLocale = null;
        }
        emit();
        if (config.dev) {
          console.warn(`[transle] Failed to load locale "${locale}".`, error);
        }
        throw error;
      });
  }

  function setLocale(locale: Locale): Promise<void> {
    return applyLocale(locale, true);
  }

  function detectLocaleFromBrowser(): Locale | null {
    if (typeof navigator === "undefined") {
      return null;
    }

    const candidates =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : [];

    const available = getLocales();
    const lowerMap = new Map(available.map((l) => [l.toLowerCase(), l]));

    for (const raw of candidates) {
      if (!raw) continue;
      const normalized = raw.toLowerCase();
      const exact = lowerMap.get(normalized);
      if (exact) return exact;

      const base = normalized.split("-")[0];
      const baseMatch = lowerMap.get(base);
      if (baseMatch) return baseMatch;
    }

    return null;
  }

  function hydrate(): Promise<void> {
    if (hydrated) {
      return Promise.resolve();
    }
    hydrated = true;

    if (canUseStorage() && config.persist) {
      const storedLocale = window.localStorage.getItem(persistKey);
      if (storedLocale && hasLocale(storedLocale)) {
        if (storedLocale !== currentLocale) {
          return applyLocale(storedLocale, false);
        }
        return Promise.resolve();
      }
    }

    if (config.detectBrowserLocale) {
      const detected = detectLocaleFromBrowser();
      if (detected && detected !== currentLocale) {
        return applyLocale(detected, false);
      }
    }

    return Promise.resolve();
  }

  function getLocale() {
    return currentLocale;
  }

  function getLocales() {
    const set = new Set<string>([
      ...Object.keys(loadedMessages),
      ...Object.keys(loaders),
    ]);
    return Array.from(set) as Locale[];
  }

  function isLoading() {
    return loadingCount > 0;
  }

  function getSnapshot() {
    return currentSnapshot;
  }

  function getServerSnapshot() {
    return serverSnapshot;
  }

  function formatNumber(
    value: number,
    options?: Intl.NumberFormatOptions,
  ): string {
    try {
      return getNumberFormatter(currentLocale, options).format(value);
    } catch {
      return String(value);
    }
  }

  function formatCurrency(
    value: number,
    currency: string,
    options?: Omit<Intl.NumberFormatOptions, "style" | "currency">,
  ): string {
    try {
      return getNumberFormatter(currentLocale, {
        ...options,
        style: "currency",
        currency,
      }).format(value);
    } catch {
      return `${value} ${currency}`;
    }
  }

  function formatDate(
    value: Date | number | string,
    options?: Intl.DateTimeFormatOptions,
  ): string {
    const date = value instanceof Date ? value : new Date(value);
    const resolvedTimeZone = options?.timeZone ?? config.timeZone;
    const resolvedOptions: Intl.DateTimeFormatOptions | undefined =
      resolvedTimeZone
        ? { ...options, timeZone: resolvedTimeZone }
        : options;

    try {
      return getDateTimeFormatter(currentLocale, resolvedOptions).format(date);
    } catch {
      return date.toISOString();
    }
  }

  function formatRelativeTime(
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options?: Intl.RelativeTimeFormatOptions,
  ): string {
    try {
      return getRelativeTimeFormatter(currentLocale, options).format(
        value,
        unit,
      );
    } catch {
      return `${value} ${unit}`;
    }
  }

  function formatList(
    values: Iterable<string>,
    options?: Intl.ListFormatOptions,
  ): string {
    const items = Array.from(values);
    try {
      return getListFormatter(currentLocale, options).format(items);
    } catch {
      return items.join(", ");
    }
  }

  function formatDisplayName(
    code: string,
    options?: Intl.DisplayNamesOptions,
  ): string {
    const resolvedOptions: Intl.DisplayNamesOptions = options ?? {
      type: "language",
    };
    try {
      return getDisplayNamesFormatter(currentLocale, resolvedOptions).of(code) ?? code;
    } catch {
      return code;
    }
  }

  function t<K extends Key>(
    key: K,
    ...args: TArgs<
      ResolveMessage<TMessages, TDefaultLocale, TFallbackLocale, K>
    >
  ): string {
    const path = key as string;
    const params = args[0] as InterpolationParams | undefined;

    const currentValue = getByPath(loadedMessages[currentLocale], path);

    if (typeof currentValue === "string") {
      return formatMessage(currentValue, params, currentLocale, path, config.dev);
    }

    if (config.fallbackLocale) {
      const fallbackValue = getByPath(
        loadedMessages[config.fallbackLocale],
        path,
      );

      if (typeof fallbackValue === "string") {
        if (config.dev) {
          console.warn(
            `[transle] Missing key "${path}" in locale "${currentLocale}", fallback to "${config.fallbackLocale}".`,
          );
        }

        return formatMessage(
          fallbackValue,
          params,
          config.fallbackLocale,
          path,
          config.dev,
        );
      }
    }

    if (config.dev) {
      console.warn(`[transle] Missing key "${path}".`);
    }

    return path;
  }

  return {
    t,
    formatNumber,
    formatCurrency,
    formatDate,
    formatRelativeTime,
    formatList,
    formatDisplayName,
    setLocale,
    loadLocale,
    hydrate,
    getLocale,
    getLocales,
    isLoading,
    subscribe,
    getSnapshot,
    getServerSnapshot,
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

const MAX_INTL_CACHE_SIZE = 200;

function stableStringify(value: unknown): string {
  if (!value || typeof value !== "object") {
    return "";
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(entries);
}

function createIntlCache<TFormatter, TOptions = undefined>(
  factory: (locale: string, options?: TOptions) => TFormatter,
) {
  const cache = new Map<string, TFormatter>();

  return (locale: string, options?: TOptions): TFormatter => {
    const key = `${locale}:${stableStringify(options)}`;
    const cached = cache.get(key);
    if (cached) {
      return cached;
    }

    const instance = factory(locale, options);
    if (cache.size >= MAX_INTL_CACHE_SIZE) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      }
    }
    cache.set(key, instance);
    return instance;
  };
}

const getNumberFormatter = createIntlCache<
  Intl.NumberFormat,
  Intl.NumberFormatOptions
>((locale, options) => new Intl.NumberFormat(locale, options));

const getDateTimeFormatter = createIntlCache<
  Intl.DateTimeFormat,
  Intl.DateTimeFormatOptions
>((locale, options) => new Intl.DateTimeFormat(locale, options));

const getRelativeTimeFormatter = createIntlCache<
  Intl.RelativeTimeFormat,
  Intl.RelativeTimeFormatOptions
>((locale, options) => new Intl.RelativeTimeFormat(locale, options));

const getListFormatter = createIntlCache<
  Intl.ListFormat,
  Intl.ListFormatOptions
>((locale, options) => new Intl.ListFormat(locale, options));

const getDisplayNamesFormatter = createIntlCache<
  Intl.DisplayNames,
  Intl.DisplayNamesOptions
>((locale, options) => new Intl.DisplayNames(locale, options ?? { type: "language" }));

const getPluralRules = createIntlCache<Intl.PluralRules>(
  (locale) => new Intl.PluralRules(locale),
);

function getPluralCategory(locale: string, count: number): string {
  try {
    return getPluralRules(locale).select(count);
  } catch {
    return count === 1 ? "one" : "other";
  }
}

function parsePluralBranches(body: string): Record<string, string> {
  const branches: Record<string, string> = {};
  let i = 0;

  while (i < body.length) {
    while (i < body.length && /\s/.test(body[i])) i++;
    if (i >= body.length) break;

    const keyStart = i;
    while (i < body.length && !/[\s{]/.test(body[i])) i++;
    const selector = body.slice(keyStart, i);

    while (i < body.length && /\s/.test(body[i])) i++;
    if (body[i] !== "{") break;

    i++; // skip '{'
    const valStart = i;
    let depth = 1;
    while (i < body.length && depth > 0) {
      if (body[i] === "{") depth++;
      else if (body[i] === "}") depth--;
      i++;
    }

    if (depth === 0) {
      branches[selector] = body.slice(valStart, i - 1);
    }
  }

  return branches;
}

function formatMessage(
  message: string,
  params: InterpolationParams | undefined,
  locale: string,
  key: string,
  dev?: boolean,
): string {
  let result = "";
  let i = 0;

  while (i < message.length) {
    // Escaped literal braces: {{name}} -> {name}
    if (message[i] === "{" && message[i + 1] === "{") {
      const closeIdx = message.indexOf("}}", i + 2);
      if (closeIdx !== -1) {
        result += "{" + message.slice(i + 2, closeIdx) + "}";
        i = closeIdx + 2;
        continue;
      }
    }

    if (message[i] !== "{") {
      result += message[i];
      i++;
      continue;
    }

    const start = i;
    let depth = 1;
    i++;
    while (i < message.length && depth > 0) {
      if (message[i] === "{") depth++;
      else if (message[i] === "}") depth--;
      i++;
    }

    if (depth !== 0) {
      result += message.slice(start);
      break;
    }

    const inner = message.slice(start + 1, i - 1);
    const pluralMatch = inner.match(/^(\w+)\s*,\s*plural\s*,([\s\S]*)$/);

    if (pluralMatch) {
      const paramName = pluralMatch[1];
      const rawValue = params?.[paramName];

      if (typeof rawValue !== "number") {
        if (dev) {
          console.warn(
            `[transle] Missing or non-numeric plural param "{${paramName}}" for key "${key}".`,
          );
        }
        result += message.slice(start, i);
        continue;
      }

      const branches = parsePluralBranches(pluralMatch[2]);
      const exactKey = `=${rawValue}`;
      const category = getPluralCategory(locale, rawValue);
      const template =
        branches[exactKey] ?? branches[category] ?? branches.other ?? "";

      const withCount = template.replace(/#/g, String(rawValue));
      result += formatMessage(withCount, params, locale, key, dev);
      continue;
    }

    const paramName = inner.trim();
    if (/^\w+$/.test(paramName)) {
      const value = params?.[paramName];
      if (value === undefined || value === null) {
        if (dev) {
          console.warn(
            `[transle] Missing interpolation param "{${paramName}}" for key "${key}".`,
          );
        }
        result += message.slice(start, i);
      } else {
        result += String(value);
      }
    } else {
      result += message.slice(start, i);
    }
  }

  return result;
}

function canUseStorage() {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

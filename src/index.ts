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

type ExactLocale<TSchema, TLocale> = TSchema extends string
  ? TLocale extends string
    ? TLocale
    : never
  : TSchema extends Record<string, unknown>
    ? TLocale extends Record<string, unknown>
      ? {
          [K in keyof TSchema]: K extends keyof TLocale
            ? ExactLocale<TSchema[K], TLocale[K]>
            : never;
        } & Record<Exclude<keyof TLocale, keyof TSchema>, never>
      : never
    : never;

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

export type InterpolationValue = string | number | boolean | InterpolationParams;

export interface InterpolationParams {
  [key: string]: InterpolationValue;
}

type InterpolationPrimitive = string | number | boolean;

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

type ParamPath<Name extends string, Value> = Name extends `${infer Head}.${infer Tail}`
  ? Head extends ""
    ? unknown
    : { [K in Head]: ParamPath<Tail, Value> }
  : Name extends ""
    ? unknown
    : { [K in Name]: Value };

type UnionToIntersection<T> = (T extends unknown ? (value: T) => void : never) extends (
  value: infer I,
) => void
  ? I
  : never;

type ParseBranchContent<S extends string> =
  S extends `${infer BeforeClose}}${infer AfterClose}`
    ? BeforeClose extends `${infer BeforeEsc}{{${string}`
      ? AfterClose extends `}${infer AfterEscaped}`
        ? ParseMessage<BeforeEsc> & ParseBranchContent<AfterEscaped>
        : BeforeClose extends `${string}{${infer VarName}`
          ? (IsValidParamName<Trim<VarName>> extends true
              ? ParamPath<Trim<VarName>, InterpolationPrimitive>
              : unknown) &
              ParseBranchContent<AfterClose>
          : ParsePluralBody<AfterClose>
      : BeforeClose extends `${string}{${infer VarName}`
        ? (IsValidParamName<Trim<VarName>> extends true
            ? ParamPath<Trim<VarName>, InterpolationPrimitive>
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
    ? AfterOpen extends `{${string}}}${infer Tail}`
      ? ParseMessage<Tail>
      : AfterOpen extends `${infer Name}, plural,${infer Rest}`
        ? IsValidParamName<Trim<Name>> extends true
          ? ParamPath<Trim<Name>, number> & ParsePluralBody<Rest>
          : AfterOpen extends `${infer VarName}}${infer Tail}`
            ? (IsValidParamName<Trim<VarName>> extends true
                ? ParamPath<Trim<VarName>, InterpolationPrimitive>
                : unknown) &
                ParseMessage<Tail>
            : unknown
        : AfterOpen extends `${infer VarName}}${infer Tail}`
          ? (IsValidParamName<Trim<VarName>> extends true
              ? ParamPath<Trim<VarName>, InterpolationPrimitive>
              : unknown) &
              ParseMessage<Tail>
          : unknown
    : unknown;

type Prettify<T> = { [K in keyof T]: T[K] } & {};

type ExactParams<TActual, TExpected> = TActual & {
  [K in keyof TActual]: K extends keyof TExpected
    ? TExpected[K] extends Record<string, unknown>
      ? ExactParams<TActual[K], TExpected[K]>
      : TActual[K]
    : never;
};

type ParseMessages<TMessage extends string> = UnionToIntersection<
  TMessage extends unknown ? ParseMessage<TMessage> : never
>;

export type ParamsOf<TMessage> = [TMessage] extends [never]
  ? InterpolationParams
  : string extends TMessage
    ? InterpolationParams
    : [TMessage] extends [string]
      ? Prettify<ParseMessages<TMessage>>
      : never;

export type TArgs<
  TMessage,
  TParams = ParamsOf<TMessage>,
> = [TMessage] extends [never]
  ? [params?: InterpolationParams]
  : string extends TMessage
    ? [params?: ExactParams<TParams, InterpolationParams>]
    : [keyof ParamsOf<TMessage>] extends [never]
      ? []
      : [params: ExactParams<TParams, ParamsOf<TMessage>>];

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
  t: <
    K extends ValidKeys<TMessages, TDefaultLocale, TFallbackLocale>,
    TParams extends ParamsOf<ResolveMessage<
      TMessages,
      TDefaultLocale,
      TFallbackLocale,
      K
    >>,
  >(
    key: K,
    ...args: TArgs<
      ResolveMessage<TMessages, TDefaultLocale, TFallbackLocale, K>,
      TParams
    >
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
  return function defineTypedLocale<const TLocale>(
    locale: TLocale & LocaleSchema<TSchema> & ExactLocale<TSchema, TLocale>,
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
  const loadedMessages: Record<string, MessageTree> = Object.assign(
    Object.create(null) as Record<string, MessageTree>,
    config.messages,
  );
  const loaders: Record<string, LocaleLoader> = Object.assign(
    Object.create(null) as Record<string, LocaleLoader>,
    config.loaders ?? {},
  );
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
  let hydrationPromise: Promise<void> | undefined;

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

  function emitIfChanged(previousLocale: Locale, wasLoading: boolean) {
    if (previousLocale !== currentLocale || wasLoading !== (loadingCount > 0)) {
      emit();
    }
  }

  function hasLocale(locale: string): locale is Locale {
    return Object.hasOwn(loadedMessages, locale) || Object.hasOwn(loaders, locale);
  }

  function subscribe(listener: I18nListener) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  async function loadLocale(locale: Locale): Promise<void> {
    if (Object.hasOwn(loadedMessages, locale)) {
      return;
    }

    const loader = Object.hasOwn(loaders, locale) ? loaders[locale] : undefined;
    if (!loader) {
      if (config.dev) {
        console.warn(`[transle] Unknown locale "${locale}".`);
      }
      return;
    }

    let promise = inFlight.get(locale);
    if (!promise) {
      try {
        promise = Promise.resolve(loader()).then((mod) => {
          const tree =
            mod &&
            typeof mod === "object" &&
            Object.hasOwn(mod, "default") &&
            mod.default &&
            typeof mod.default === "object" &&
            !Array.isArray(mod.default)
              ? mod.default
              : mod;

          if (!isMessageTree(tree)) {
            throw new TypeError(
              `[transle] Locale loader for "${locale}" did not return a message object.`,
            );
          }

          loadedMessages[locale] = tree;
          return tree;
        });
      } catch (error) {
        promise = Promise.reject(error);
      }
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

    if (Object.hasOwn(loadedMessages, locale)) {
      const previousLocale = currentLocale;
      const wasLoading = loadingCount > 0;
      pendingLocale = null;
      currentLocale = locale;

      if (shouldPersist && config.persist) {
        persistLocale(locale, persistKey, config.dev);
      }

      emitIfChanged(previousLocale, wasLoading);
      return Promise.resolve();
    }

    const previousLocale = currentLocale;
    const wasLoading = loadingCount > 0;
    pendingLocale = locale;
    loadingCount += 1;
    emitIfChanged(previousLocale, wasLoading);

    return loadLocale(locale)
      .then(() => {
        const previousLocale = currentLocale;
        const wasLoading = loadingCount > 0;
        loadingCount = Math.max(0, loadingCount - 1);
        if (pendingLocale === locale) {
          pendingLocale = null;
          currentLocale = locale;

          if (shouldPersist && config.persist) {
            persistLocale(locale, persistKey, config.dev);
          }
        }
        emitIfChanged(previousLocale, wasLoading);
      })
      .catch((error) => {
        const previousLocale = currentLocale;
        const wasLoading = loadingCount > 0;
        loadingCount = Math.max(0, loadingCount - 1);
        if (pendingLocale === locale) {
          pendingLocale = null;
        }
        emitIfChanged(previousLocale, wasLoading);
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
    if (hydrationPromise) return hydrationPromise;
    if (hydrated) return Promise.resolve();

    hydrationPromise = Promise.resolve()
      .then(() => {
        if (config.persist) {
          const storedLocale = readPersistedLocale(persistKey, config.dev);
          if (storedLocale && hasLocale(storedLocale)) {
            if (storedLocale !== currentLocale) {
              return applyLocale(storedLocale, false);
            }
            return;
          }
        }

        if (config.detectBrowserLocale) {
          const detected = detectLocaleFromBrowser();
          if (detected && detected !== currentLocale) {
            return applyLocale(detected, false);
          }
        }

        return undefined;
      })
      .then(
        () => {
          hydrated = true;
        },
        (error: unknown) => {
          hydrationPromise = undefined;
          throw error;
        },
      );

    return hydrationPromise;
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
    return getNumberFormatter(currentLocale, options).format(value);
  }

  function formatCurrency(
    value: number,
    currency: string,
    options?: Omit<Intl.NumberFormatOptions, "style" | "currency">,
  ): string {
    return getNumberFormatter(currentLocale, {
      ...options,
      style: "currency",
      currency,
    }).format(value);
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

    return getDateTimeFormatter(currentLocale, resolvedOptions).format(date);
  }

  function formatRelativeTime(
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options?: Intl.RelativeTimeFormatOptions,
  ): string {
    return getRelativeTimeFormatter(currentLocale, options).format(value, unit);
  }

  function formatList(
    values: Iterable<string>,
    options?: Intl.ListFormatOptions,
  ): string {
    const items = Array.from(values);
    return getListFormatter(currentLocale, options).format(items);
  }

  function formatDisplayName(
    code: string,
    options?: Intl.DisplayNamesOptions,
  ): string {
    const resolvedOptions: Intl.DisplayNamesOptions = options ?? {
      type: "language",
    };
    return getDisplayNamesFormatter(currentLocale, resolvedOptions).of(code) ?? code;
  }

  function t<
    K extends Key,
    TParams extends
      ParamsOf<ResolveMessage<TMessages, TDefaultLocale, TFallbackLocale, K>>,
  >(
    key: K,
    ...args: TArgs<
      ResolveMessage<TMessages, TDefaultLocale, TFallbackLocale, K>,
      TParams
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
    if (acc && typeof acc === "object" && Object.hasOwn(acc, key)) {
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
      cache.delete(key);
      cache.set(key, cached);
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
  return getPluralRules(locale).select(count);
}

function parsePluralBranches(body: string): Record<string, string> {
  const branches = Object.create(null) as Record<string, string>;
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
        result += `{${message.slice(i + 2, closeIdx)}}`;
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
    const pluralMatch = inner.match(/^([^,\s]+)\s*,\s*plural\s*,([\s\S]*)$/);

    if (pluralMatch) {
      const paramName = pluralMatch[1];
      const rawValue = getInterpolationValue(params, paramName);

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
    if (/^[^{}\s,#=]+$/.test(paramName)) {
      const value = getInterpolationValue(params, paramName);
      if (value === undefined) {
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

function getInterpolationValue(
  params: InterpolationParams | undefined,
  path: string,
): string | number | boolean | undefined {
  let current: unknown = params;
  for (const key of path.split(".")) {
    if (
      !current ||
      typeof current !== "object" ||
      !Object.hasOwn(current, key)
    ) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }

  return typeof current === "string" ||
    typeof current === "number" ||
    typeof current === "boolean"
    ? current
    : undefined;
}

function isMessageTree(value: unknown): value is MessageTree {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const visited = new WeakSet<object>();
  const isTree = (candidate: object): boolean => {
    if (visited.has(candidate)) return true;
    visited.add(candidate);

    return Object.values(candidate).every(
      (entry) =>
        typeof entry === "string" ||
        (entry !== null &&
          typeof entry === "object" &&
          !Array.isArray(entry) &&
          isTree(entry)),
    );
  };

  return isTree(value);
}

function getStorage(dev?: boolean): Storage | undefined {
  try {
    if (typeof window === "undefined") return undefined;
    return window.localStorage;
  } catch (error) {
    if (dev) console.warn("[transle] Could not access localStorage.", error);
    return undefined;
  }
}

function readPersistedLocale(key: string, dev?: boolean): string | null {
  const storage = getStorage(dev);
  if (!storage) return null;

  try {
    return storage.getItem(key);
  } catch (error) {
    if (dev) console.warn("[transle] Could not read the persisted locale.", error);
    return null;
  }
}

function persistLocale(locale: string, key: string, dev?: boolean): void {
  const storage = getStorage(dev);
  if (!storage) return;

  try {
    storage.setItem(key, locale);
  } catch (error) {
    if (dev) console.warn("[transle] Could not persist the locale.", error);
  }
}

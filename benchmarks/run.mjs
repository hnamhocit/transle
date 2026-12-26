import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { createIntl, createIntlCache } from "@formatjs/intl";
import esbuild from "esbuild";
import i18next from "i18next";
import { createI18n } from "../dist/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const tmpDir = path.join(__dirname, ".tmp");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function getPkgVersion(pkgName, baseDir = __dirname) {
  const pkgPath = path.join(baseDir, "node_modules", pkgName, "package.json");
  return readJson(pkgPath).version;
}

function countRuntimeDeps(pkgName, baseDir = __dirname, visited = new Set()) {
  if (visited.has(pkgName)) return visited;
  visited.add(pkgName);
  const pkgPath = path.join(baseDir, "node_modules", pkgName, "package.json");
  if (!fs.existsSync(pkgPath)) return visited;
  const pkg = readJson(pkgPath);
  const deps = Object.keys(pkg.dependencies ?? {});
  for (const dep of deps) {
    countRuntimeDeps(dep, baseDir, visited);
  }
  return visited;
}

function directDepCount(pkgName, baseDir = __dirname) {
  const pkgPath = path.join(baseDir, "node_modules", pkgName, "package.json");
  if (!fs.existsSync(pkgPath)) return 0;
  return Object.keys(readJson(pkgPath).dependencies ?? {}).length;
}

function measureBundle(name, source, external = []) {
  fs.mkdirSync(tmpDir, { recursive: true });
  const entryPath = path.join(tmpDir, `${name}.mjs`);
  fs.writeFileSync(entryPath, source, "utf8");

  const result = esbuild.buildSync({
    entryPoints: [entryPath],
    bundle: true,
    minify: true,
    treeShaking: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    external,
    write: false,
    logLevel: "silent",
    nodePaths: [path.join(__dirname, "node_modules")],
  });

  const code = result.outputFiles[0].contents;
  const rawBytes = code.byteLength;
  const gzipBytes = zlib.gzipSync(code, { level: 9 }).byteLength;

  return { rawBytes, gzipBytes };
}

let benchSink = 0;

function runBench(label, fn, { warmup = 20_000, iterations = 100_000, runs = 5 } = {}) {
  for (let i = 0; i < warmup; i++) {
    const out = fn(i);
    if (typeof out === "string") benchSink = (benchSink + out.length) | 0;
  }

  const samples = [];
  for (let r = 0; r < runs; r++) {
    const start = performance.now();
    let localSink = 0;
    for (let i = 0; i < iterations; i++) {
      const out = fn(i);
      if (typeof out === "string") localSink = (localSink + out.length) | 0;
    }
    const elapsedMs = performance.now() - start;
    benchSink = (benchSink ^ localSink) | 0;
    samples.push(elapsedMs);
  }

  samples.sort((a, b) => a - b);
  const medianMs = samples[Math.floor(samples.length / 2)];
  const opsPerSec = Math.round((iterations / medianMs) * 1000);

  return {
    label,
    iterations,
    runs,
    warmup,
    msPer100k: Number(((medianMs / iterations) * 100_000).toFixed(2)),
    opsPerSec,
  };
}

async function main() {
  // Ensure fresh transle dist build exists
  const transleDist = path.join(rootDir, "dist", "index.js");
  if (!fs.existsSync(transleDist)) {
    execFileSync("npm", ["run", "build"], { cwd: rootDir, stdio: "inherit" });
  }

  const translePkg = readJson(path.join(rootDir, "package.json"));
  const i18nextVersion = getPkgVersion("i18next");
  const reactI18nextVersion = getPkgVersion("react-i18next");
  const reactIntlVersion = getPkgVersion("react-intl");
  const formatjsIntlVersion = getPkgVersion("@formatjs/intl");

  // 1. Bundle size measurements (identical minimal usage)
  const bundleCore = {
    transle: measureBundle(
      "transle-core",
      `
import { createI18n } from ${JSON.stringify(path.join(rootDir, "dist/index.js"))};
const i18n = createI18n({
  defaultLocale: "en",
  messages: {
    en: {
      hello: "Hello {name}",
      items: "{count, plural, =0 {no items} one {# item} other {# items}}",
    },
  },
});
console.log(i18n.t("hello", { name: "Nam" }), i18n.t("items", { count: 2 }), i18n.formatCurrency(1299000, "VND"));
`,
    ),
    i18next: measureBundle(
      "i18next-core",
      `
import i18next from "i18next";
i18next.init({
  lng: "en",
  resources: {
    en: {
      translation: {
        hello: "Hello {{name}}",
        items_zero: "no items",
        items_one: "{{count}} item",
        items_other: "{{count}} items",
      },
    },
  },
});
console.log(i18next.t("hello", { name: "Nam" }), i18next.t("items", { count: 2 }), new Intl.NumberFormat("en", { style: "currency", currency: "VND" }).format(1299000));
`,
    ),
    formatjsIntl: measureBundle(
      "formatjs-core",
      `
import { createIntl, createIntlCache } from "@formatjs/intl";
const cache = createIntlCache();
const intl = createIntl({
  locale: "en",
  messages: {
    hello: "Hello {name}",
    items: "{count, plural, =0 {no items} one {# item} other {# items}}",
  },
}, cache);
console.log(intl.formatMessage({ id: "hello" }, { name: "Nam" }), intl.formatMessage({ id: "items" }, { count: 2 }), intl.formatNumber(1299000, { style: "currency", currency: "VND" }));
`,
    ),
  };

  const bundleReact = {
    transle: measureBundle(
      "transle-react",
      `
import { createI18n } from ${JSON.stringify(path.join(rootDir, "dist/react.js"))};
const useI18n = createI18n({
  defaultLocale: "en",
  persist: true,
  messages: {
    en: {
      hello: "Hello {name}",
      items: "{count, plural, =0 {no items} one {# item} other {# items}}",
    },
  },
});
export function App() {
  const i18n = useI18n();
  return i18n.t("hello", { name: "Nam" }) + i18n.t("items", { count: 2 });
}
`,
      ["react", "react-dom"],
    ),
    i18next: measureBundle(
      "i18next-react",
      `
import i18next from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
i18next.use(initReactI18next).init({
  lng: "en",
  resources: {
    en: {
      translation: {
        hello: "Hello {{name}}",
        items_zero: "no items",
        items_one: "{{count}} item",
        items_other: "{{count}} items",
      },
    },
  },
});
export function App() {
  const { t } = useTranslation();
  return t("hello", { name: "Nam" }) + t("items", { count: 2 });
}
`,
      ["react", "react-dom"],
    ),
    reactIntl: measureBundle(
      "react-intl",
      `
import { IntlProvider, useIntl } from "react-intl";
export function App() {
  const intl = useIntl();
  return intl.formatMessage({ id: "hello" }, { name: "Nam" }) + intl.formatMessage({ id: "items" }, { count: 2 });
}
export { IntlProvider };
`,
      ["react", "react-dom"],
    ),
  };

  // Cleanup temp entry files
  fs.rmSync(tmpDir, { recursive: true, force: true });

  // 2. Runtime dependency counts
  const transleDeps = Object.keys(translePkg.dependencies ?? {});
  const i18nextTree = countRuntimeDeps("i18next");
  i18nextTree.delete("i18next");
  const reactI18nextTree = countRuntimeDeps("react-i18next");
  reactI18nextTree.delete("react-i18next");
  const formatjsTree = countRuntimeDeps("@formatjs/intl");
  formatjsTree.delete("@formatjs/intl");
  const reactIntlTree = countRuntimeDeps("react-intl");
  reactIntlTree.delete("react-intl");

  const dependencies = {
    transle: {
      coreDirect: transleDeps.length,
      coreTransitive: transleDeps.length,
      reactTransitive: transleDeps.length,
    },
    i18next: {
      coreDirect: directDepCount("i18next"),
      coreTransitive: i18nextTree.size,
      reactTransitive: reactI18nextTree.size,
    },
    reactIntl: {
      coreDirect: directDepCount("@formatjs/intl"),
      coreTransitive: formatjsTree.size,
      reactTransitive: reactIntlTree.size,
    },
  };

  // 3. Setup runtime benchmark instances
  const transleI18n = createI18n({
    defaultLocale: "en",
    timeZone: "UTC",
    messages: {
      en: {
        nav: { home: "Home" },
        greet: "Hello {name}, welcome to {app}",
        items: "{count, plural, =0 {no items} one {# item} other {# items}}",
      },
    },
  });

  const i18nextInstance = i18next.createInstance();
  await i18nextInstance.init({
    lng: "en",
    interpolation: { escapeValue: false },
    resources: {
      en: {
        translation: {
          nav: { home: "Home" },
          greet: "Hello {{name}}, welcome to {{app}}",
          items_zero: "no items",
          items_one: "{{count}} item",
          items_other: "{{count}} items",
        },
      },
    },
  });

  const intlCache = createIntlCache();
  const formatjsInstance = createIntl(
    {
      locale: "en",
      timeZone: "UTC",
      messages: {
        "nav.home": "Home",
        greet: "Hello {name}, welcome to {app}",
        items: "{count, plural, =0 {no items} one {# item} other {# items}}",
      },
    },
    intlCache,
  );

  const counts = [0, 1, 2, 5];

  const runtime = {
    staticLookup: {
      transle: runBench("transle static", () => transleI18n.t("nav.home")),
      i18next: runBench("i18next static", () => i18nextInstance.t("nav.home")),
      reactIntl: runBench("react-intl static", () =>
        formatjsInstance.formatMessage({ id: "nav.home" }),
      ),
    },
    interpolation: {
      transle: runBench("transle interpolation", () =>
        transleI18n.t("greet", { name: "Nam", app: "transle" }),
      ),
      i18next: runBench("i18next interpolation", () =>
        i18nextInstance.t("greet", { name: "Nam", app: "transle" }),
      ),
      reactIntl: runBench("react-intl interpolation", () =>
        formatjsInstance.formatMessage(
          { id: "greet" },
          { name: "Nam", app: "transle" },
        ),
      ),
    },
    pluralization: {
      transle: runBench("transle plural", (i) =>
        transleI18n.t("items", { count: counts[i & 3] }),
      ),
      i18next: runBench("i18next plural", (i) =>
        i18nextInstance.t("items", { count: counts[i & 3] }),
      ),
      reactIntl: runBench("react-intl plural", (i) =>
        formatjsInstance.formatMessage({ id: "items" }, { count: counts[i & 3] }),
      ),
    },
    currencyFormatting: {
      transle: runBench(
        "transle formatCurrency (cached)",
        (i) => transleI18n.formatCurrency(1299000 + (i & 15), "VND"),
        { warmup: 2_000, iterations: 100_000, runs: 5 },
      ),
      uncachedIntl: runBench(
        "new Intl.NumberFormat (uncached)",
        (i) =>
          new Intl.NumberFormat("en", {
            style: "currency",
            currency: "VND",
          }).format(1299000 + (i & 15)),
        { warmup: 200, iterations: 5_000, runs: 5 },
      ),
      reactIntl: runBench(
        "react-intl formatNumber (cached)",
        (i) =>
          formatjsInstance.formatNumber(1299000 + (i & 15), {
            style: "currency",
            currency: "VND",
          }),
        { warmup: 2_000, iterations: 100_000, runs: 5 },
      ),
    },
  };

  const results = {
    meta: {
      generatedAt: new Date().toISOString(),
      node: process.version,
      platform: `${os.platform()} ${os.release()} (${os.arch()})`,
      cpu: os.cpus()[0]?.model ?? "Unknown CPU",
      cores: os.cpus().length,
      methodology: {
        bundler: `esbuild ${getPkgVersion("esbuild")} (minify, tree-shake, ESM, browser target ES2022) + zlib.gzipSync level 9`,
        runtime:
          "Median of 5 runs via performance.now() after warmup (100k iterations per lookup/plural/cached-format run; 5k for uncached Intl.NumberFormat)",
      },
      versions: {
        transle: translePkg.version,
        i18next: i18nextVersion,
        reactI18next: reactI18nextVersion,
        formatjsIntl: formatjsIntlVersion,
        reactIntl: reactIntlVersion,
      },
    },
    bundle: {
      core: bundleCore,
      react: bundleReact,
    },
    dependencies,
    runtime,
  };

  const outPath = path.join(__dirname, "results.json");
  fs.writeFileSync(outPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
  console.log(`Wrote benchmark results to ${outPath}`);
  console.log(
    JSON.stringify(
      {
        coreGzipKB: {
          transle: (bundleCore.transle.gzipBytes / 1024).toFixed(2),
          i18next: (bundleCore.i18next.gzipBytes / 1024).toFixed(2),
          formatjsIntl: (bundleCore.formatjsIntl.gzipBytes / 1024).toFixed(2),
        },
        reactGzipKB: {
          transle: (bundleReact.transle.gzipBytes / 1024).toFixed(2),
          i18next: (bundleReact.i18next.gzipBytes / 1024).toFixed(2),
          reactIntl: (bundleReact.reactIntl.gzipBytes / 1024).toFixed(2),
        },
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

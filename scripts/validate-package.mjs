import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rootPackage = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "transle-package-check-"));

try {
  const packOutput = execFileSync(
    "npm",
    ["pack", "--json", "--pack-destination", tempDir],
    { cwd: root, encoding: "utf8" },
  );
  const [packed] = JSON.parse(packOutput);
  if (!packed?.filename) throw new Error("npm pack did not create a tarball");
  if (packed.name !== rootPackage.name || packed.version !== rootPackage.version) {
    throw new Error("Packed package name or version does not match package.json");
  }

  const packedFiles = new Set(packed.files.map(({ path: filePath }) => filePath));
  const exportTargets = Object.values(rootPackage.exports).flatMap((conditions) =>
    Object.values(conditions).flatMap((mode) => Object.values(mode)),
  );
  for (const target of [...exportTargets, "README.md", "LICENSE"]) {
    const filePath = target.replace(/^\.\//, "");
    if (!packedFiles.has(filePath)) {
      throw new Error(`Published package is missing ${filePath}`);
    }
  }
  const tarballPath = path.join(tempDir, packed.filename);

  const consumerDir = path.join(tempDir, "consumer");
  fs.mkdirSync(consumerDir);
  fs.writeFileSync(
    path.join(consumerDir, "package.json"),
    JSON.stringify({ name: "transle-package-consumer", private: true, type: "module" }),
  );
  execFileSync(
    "npm",
    [
      "install",
      "--no-package-lock",
      "--no-save",
      tarballPath,
      `react@${rootPackage.devDependencies.react}`,
      "typescript@5.0.4",
    ],
    { cwd: consumerDir, stdio: "inherit" },
  );

  fs.writeFileSync(
    path.join(consumerDir, "esm.mjs"),
    `import { createI18n } from "@hnamhocit/transle";\n` +
      `import { createI18n as createReactI18n } from "@hnamhocit/transle/react";\n` +
      `const i18n = createI18n({ defaultLocale: "en", messages: { en: { greeting: "Hello {name}" } } });\n` +
      `const useI18n = createReactI18n({ defaultLocale: "en", messages: { en: { greeting: "Hello" } } });\n` +
      `if (i18n.t("greeting", { name: "Ada" }) !== "Hello Ada" || useI18n.getLocale() !== "en") process.exit(1);\n`,
  );
  fs.writeFileSync(
    path.join(consumerDir, "cjs.cjs"),
    `const { createI18n } = require("@hnamhocit/transle");\n` +
      `const { createI18n: createReactI18n } = require("@hnamhocit/transle/react");\n` +
      `const i18n = createI18n({ defaultLocale: "en", messages: { en: { ok: "OK" } } });\n` +
      `const useI18n = createReactI18n({ defaultLocale: "en", messages: { en: { ok: "OK" } } });\n` +
      `if (i18n.t("ok") !== "OK" || useI18n.getLocale() !== "en") process.exit(1);\n`,
  );
  fs.writeFileSync(
    path.join(consumerDir, "esm-types.mts"),
    `import { createI18n } from "@hnamhocit/transle";\n` +
      `import { createI18n as createReactI18n } from "@hnamhocit/transle/react";\n` +
      `const i18n = createI18n({ defaultLocale: "en", messages: { en: { greeting: "Hello {name}" } } });\n` +
      `i18n.t("greeting", { name: "Ada" });\n` +
      `// @ts-expect-error bad key\n` +
      `i18n.t("missing");\n` +
      `const useI18n = createReactI18n({ defaultLocale: "en", messages: { en: { ok: "OK" } } });\n` +
      `useI18n().t("ok");\n`,
  );
  fs.writeFileSync(
    path.join(consumerDir, "cjs-types.cts"),
    `import transle = require("@hnamhocit/transle");\n` +
      `import react = require("@hnamhocit/transle/react");\n` +
      `const i18n = transle.createI18n({ defaultLocale: "en", messages: { en: { greeting: "Hello {name}" } } });\n` +
      `i18n.t("greeting", { name: "Ada" });\n` +
      `// @ts-expect-error bad key\n` +
      `i18n.t("missing");\n` +
      `const useI18n = react.createI18n({ defaultLocale: "en", messages: { en: { ok: "OK" } } });\n` +
      `useI18n().t("ok");\n`,
  );
  fs.writeFileSync(
    path.join(consumerDir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "NodeNext",
        moduleResolution: "NodeNext",
        strict: true,
        noEmit: true,
      },
      include: ["esm-types.mts", "cjs-types.cts"],
    }),
  );

  execFileSync(process.execPath, [path.join(consumerDir, "esm.mjs")], {
    cwd: consumerDir,
    stdio: "inherit",
  });
  execFileSync(process.execPath, [path.join(consumerDir, "cjs.cjs")], {
    cwd: consumerDir,
    stdio: "inherit",
  });
  execFileSync(
    path.join(consumerDir, "node_modules", ".bin", "tsc"),
    ["--project", "tsconfig.json"],
    { cwd: consumerDir, stdio: "inherit" },
  );

  console.log(
    `Packed ESM, CommonJS, and NodeNext type imports passed (${packed.filename}, ${packed.size} bytes).`,
  );
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join } from "node:path";

import { describe, expect, it } from "vitest";

const projectRoot = process.cwd();
const legacyClassPrefix = ["x", "i"].join("");
const legacyFontName = ["x", "eicon"].join("");
const searchableExtensions = new Set([".css", ".json", ".md", ".ts", ".tsx"]);
const legacyIconPattern = new RegExp(
  `\\b${legacyClassPrefix}(?:-[a-z0-9-]+)?\\b|${legacyFontName}`,
  "i",
);

const collectTextFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return collectTextFiles(path);
    return searchableExtensions.has(extname(path)) ? [path] : [];
  });

describe("아이콘 라이브러리", () => {
  it("이전 아이콘 클래스와 폰트 참조를 남기지 않는다", () => {
    const files = [
      ...collectTextFiles(join(projectRoot, "src")),
      ...collectTextFiles(join(projectRoot, "docs")),
      join(projectRoot, "package.json"),
    ];
    const legacyReferences = files.filter((file) =>
      legacyIconPattern.test(readFileSync(file, "utf8")),
    );

    expect(legacyReferences).toEqual([]);
    expect(
      existsSync(
        join(projectRoot, "public", "fonts", `${legacyFontName}.woff`),
      ),
    ).toBe(false);
    expect(
      existsSync(
        join(projectRoot, "public", "fonts", `${legacyFontName}.woff2`),
      ),
    ).toBe(false);
  });

  it("공식 React Heroicons 패키지를 사용한다", () => {
    const packageJson = JSON.parse(
      readFileSync(join(projectRoot, "package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };

    expect(packageJson.dependencies?.["@heroicons/react"]).toBeDefined();
  });
});

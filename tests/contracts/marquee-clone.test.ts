import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Marquee's loop repeats its slot `copies` times. Every copy after the
 * first must stay out of the accessibility tree AND the tab order: with
 * only `aria-hidden`, links and buttons in the strip are still focusable
 * again in each clone. Source contract, in the same style as
 * `tests/a11y/aria-label.test.ts` (this suite cannot render `.astro`).
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const source = readFileSync(
  join(root, "src", "components", "data-display", "Marquee.astro"),
  "utf8",
);

describe("Marquee copies", () => {
  it("renders the group from one loop fed by one rendered slot", () => {
    expect(source).toContain('class="aui-marquee__group"');
    expect(source).toContain("groupIndexes.map");
    expect(source.match(/set:html=\{content\}/g)).toHaveLength(1);
  });

  it("keeps every copy after the first out of the accessibility tree and tab order", () => {
    expect(source).toContain('aria-hidden={i > 0 ? "true" : undefined}');
    expect(source).toContain("inert={i > 0 ? true : undefined}");
  });

  it("never drops below two copies (the loop needs a seam)", () => {
    expect(source).toMatch(/Math\.max\(2,\s*Math\.floor\(copiesProp\)\)/);
    expect(source).toContain("--aui-marquee-shift:");
  });

  it("removes the clones entirely when reduced motion stops the loop", () => {
    expect(source).toMatch(
      /\.aui-marquee__group\[aria-hidden="true"\]\s*\{\s*display:\s*none;/,
    );
  });
});

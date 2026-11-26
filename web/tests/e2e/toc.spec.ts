import {expect, test} from "@playwright/test";

/** The right-hand "On this page" rail follows the section in view. */
test.describe("TOC active section", () => {
    const PAGE = "/components/reveal/";

    const activeLabel = (page: import("@playwright/test").Page) =>
        page.locator(".docs-toc-link.is-active");

    const scrollToSection = async (
        page: import("@playwright/test").Page,
        id: string,
        offset = 0,
    ) => {
        await page.evaluate(
            ({id, offset}) => {
                const section = document.getElementById(id)!;
                let top = 0;
                let node: HTMLElement | null = section;
                while (node) {
                    top += node.offsetTop;
                    node = node.offsetParent as HTMLElement | null;
                }
                window.scrollTo({top: top - offset, behavior: "instant"});
            },
            {id, offset},
        );
        await page.evaluate(
            () =>
                new Promise<void>((resolve) =>
                    requestAnimationFrame(() =>
                        requestAnimationFrame(() => resolve()),
                    ),
                ),
        );
    };

    test("tracks the section in view and rewinds on scroll back", async ({
        page,
    }) => {
        await page.goto(PAGE);

        // SSR marks the first entry active before any script runs.
        await expect(activeLabel(page)).toHaveCount(1);
        await expect(activeLabel(page)).toHaveAttribute("href", "#overview");
        await expect(activeLabel(page)).toHaveAttribute(
            "aria-current",
            "location",
        );

        await scrollToSection(page, "demos", 60);
        await expect(activeLabel(page)).toHaveAttribute("href", "#demos");
        await expect(
            page.locator('.docs-toc-link[href="#overview"]'),
        ).not.toHaveClass(/is-active/);
        await expect(
            page.locator('.docs-toc-link[href="#overview"]'),
        ).not.toHaveAttribute("aria-current");

        await scrollToSection(page, "faq", 60);
        await expect(activeLabel(page)).toHaveAttribute("href", "#faq");

        // Scrolling back restores the earlier section.
        await scrollToSection(page, "demos", 60);
        await expect(activeLabel(page)).toHaveAttribute("href", "#demos");

        await page.evaluate(() =>
            window.scrollTo({top: 0, behavior: "instant"}),
        );
        await page.evaluate(
            () =>
                new Promise<void>((resolve) =>
                    requestAnimationFrame(() =>
                        requestAnimationFrame(() => resolve()),
                    ),
                ),
        );
        await expect(activeLabel(page)).toHaveAttribute("href", "#overview");
        await expect(activeLabel(page)).toHaveAttribute(
            "aria-current",
            "location",
        );
    });
});

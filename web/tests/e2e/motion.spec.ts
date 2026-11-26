import {expect, test} from "@playwright/test";

/**
 * Rendered-DOM motion checks. These run against the built docs pages so
 * the real component CSS (and scoped classes) is what gets measured —
 * source-regex contracts cannot catch layout or computed-style drift.
 *
 * Covered:
 * - Marquee fills its line, loops without a blank band, and renders extra
 *   copies inert/hidden from assistive tech.
 * - Reveal `trigger="view"` really uses a view timeline and its progress
 *   follows the scroll position forwards and backwards.
 * - Under `prefers-reduced-motion: reduce`, no rendered `aui-*` element
 *   keeps a real animation or transition, with spot checks for Marquee,
 *   Reveal, Dialog, Popover, Toast, HoverCard and Button's press state.
 */

const MARQUEE_PAGE = "/components/marquee/";
const REVEAL_PAGE = "/components/reveal/";
const BUTTON_PAGE = "/components/button/";

const parseTimes = (value: string): number[] =>
    value.split(",").map((part) => {
        const time = part.trim();
        const number = Number.parseFloat(time);
        return time.endsWith("ms") ? number / 1000 : number;
    });

test.describe("Marquee rendered geometry", () => {
    test("fills its flex line instead of shrinking to content", async ({page}) => {
        await page.goto(MARQUEE_PAGE);

        const strip = page.locator("#demo-marquee-basic .aui-marquee");
        await expect(strip).toBeVisible();

        const data = await strip.evaluate((el) => {
            const parent = el.parentElement as HTMLElement;
            const parentStyle = getComputedStyle(parent);
            const contentWidth =
                parent.clientWidth -
                Number.parseFloat(parentStyle.paddingLeft) -
                Number.parseFloat(parentStyle.paddingRight);
            const track = el.querySelector(".aui-marquee__track") as HTMLElement;
            const groups = Array.from(
                el.querySelectorAll<HTMLElement>(".aui-marquee__group"),
            );
            return {
                wrapperWidth: el.getBoundingClientRect().width,
                contentWidth,
                trackWidth: track.getBoundingClientRect().width,
                groupWidth: groups[0].getBoundingClientRect().width,
                groups: groups.map((group) => ({
                    ariaHidden: group.getAttribute("aria-hidden"),
                    inert: group.hasAttribute("inert"),
                })),
            };
        });

        // Fills the line (a flex item used to shrink to its content).
        expect(data.wrapperWidth).toBeGreaterThan(data.contentWidth - 1);

        // Every copy after the first is out of the tab order and AT.
        expect(data.groups.length).toBeGreaterThan(1);
        expect(data.groups[0]).toEqual({ariaHidden: null, inert: false});
        for (const copy of data.groups.slice(1)) {
            expect(copy).toEqual({ariaHidden: "true", inert: true});
        }

        // The shift is one copy, so at the end of the loop the track still
        // covers the strip — no blank band for short content.
        expect(data.trackWidth - data.groupWidth).toBeGreaterThanOrEqual(
            data.wrapperWidth - 1,
        );
    });

    test("vertical strip is height-bounded to one copy", async ({page}) => {
        await page.goto(MARQUEE_PAGE);

        const strip = page.locator("#demo-marquee-vertical .aui-marquee");
        await expect(strip).toBeVisible();

        const data = await strip.evaluate((el) => {
            const track = el.querySelector(".aui-marquee__track") as HTMLElement;
            const groups = Array.from(
                el.querySelectorAll<HTMLElement>(".aui-marquee__group"),
            );
            return {
                wrapperHeight: el.getBoundingClientRect().height,
                trackHeight: track.getBoundingClientRect().height,
                groupHeight: groups[0].getBoundingClientRect().height,
                copies: groups.length,
            };
        });

        // The window is no taller than one copy, so the list never reads as
        // doubled, and one shift still covers it.
        expect(data.wrapperHeight).toBeLessThanOrEqual(data.groupHeight + 1);
        expect(data.copies).toBeGreaterThan(1);
        expect(data.trackHeight - data.groupHeight).toBeGreaterThanOrEqual(
            data.wrapperHeight - 1,
        );
    });
});

test.describe("Marquee pause control", () => {
    test("stops and resumes the loop with no JavaScript", async ({page}) => {
        await page.goto(MARQUEE_PAGE);
        const track = page.locator("#demo-marquee-basic .aui-marquee__track");
        const toggle = page.locator(
            "#demo-marquee-basic .aui-marquee__pause-input",
        );
        const control = page.locator("#demo-marquee-basic .aui-marquee__pause");

        await expect(control).toBeVisible();
        await expect(track).toHaveCSS("animation-play-state", "running");

        await control.click();
        await expect(toggle).toBeChecked();
        await expect(track).toHaveCSS("animation-play-state", "paused");

        // The paused state is not tied to hover: leaving the strip keeps it.
        await page.locator("#demo-marquee-basic h3").hover();
        await expect(track).toHaveCSS("animation-play-state", "paused");

        // A real checkbox, so the keyboard toggles it too.
        await toggle.focus();
        await page.keyboard.press("Space");
        await expect(toggle).not.toBeChecked();
        await expect(track).toHaveCSS("animation-play-state", "running");
    });
});

test.describe("Reveal view timeline", () => {
    test("is scroll-linked and reverses when scrolling back", async ({page}) => {
        await page.goto(REVEAL_PAGE);

        const supported = await page.evaluate(() =>
            CSS.supports("animation-timeline: view()"),
        );
        test.skip(!supported, "scroll-driven animations are unsupported here");

        const item = page.locator("#demo-reveal-on-scroll .aui-reveal").last();
        await expect(item).toHaveCSS("animation-timeline", "view()");
        await expect(item).toHaveCSS("animation-range", /entry .*cover 40%/);

        const viewportHeight = page.viewportSize()?.height ?? 720;

        // The card's layout position, not its animated rect: `translate`
        // moves the rect, which would give each fade state a different
        // scroll target.
        const documentTop = await item.evaluate((el) => {
            let top = 0;
            let node: HTMLElement | null = el;
            while (node) {
                top += node.offsetTop;
                node = node.offsetParent as HTMLElement | null;
            }
            return top;
        });

        // Place the card's top at an explicit viewport offset and read the
        // animation's progress there. This depends only on where the card
        // sits in the viewport, not on how long the page is or where the
        // demo happens to be.
        const place = async (offset: number) => {
            await page.evaluate(
                (scrollTop) => {
                    window.scrollTo({top: scrollTop, behavior: "instant"});
                },
                documentTop - offset,
            );
            // Two frames: the view timeline recomputes after the scroll.
            await page.evaluate(
                () =>
                    new Promise<void>((resolve) => {
                        requestAnimationFrame(() =>
                            requestAnimationFrame(() => resolve()),
                        );
                    }),
            );
            return item.evaluate(
                (el) =>
                    el.getAnimations()[0]?.effect?.getComputedTiming()
                        .progress ?? -1,
            );
        };

        // Below the fold: not started.
        expect(await place(viewportHeight + 100)).toBeLessThan(0.05);
        // Entering at 80% of the viewport: partway through the fade.
        const mid = await place(viewportHeight * 0.8);
        expect(mid).toBeGreaterThanOrEqual(0.2);
        expect(mid).toBeLessThanOrEqual(0.8);
        // Scrolled past: complete.
        expect(await place(-100)).toBeGreaterThan(0.95);
        // Not a one-shot: returning to the same position restores the
        // same mid-fade progress.
        expect(await place(viewportHeight * 0.8)).toBeCloseTo(mid, 2);
    });
});

// Every documented component whose source declares an animation or a
// transition (subcomponents without their own page are covered through
// the parent page). Kept explicit so a new animated component shows up in
// review when the suite needs extending.
const ANIMATED_SLUGS = [
    "accordion",
    "alert",
    "alert-dialog",
    "attachment",
    "autocomplete",
    "avatar",
    "badge",
    "banner",
    "before-after",
    "breadcrumb",
    "bubble",
    "button",
    "carousel",
    "chart",
    "checkbox",
    "clipboard",
    "collapsible",
    "combobox",
    "date-picker",
    "dialog",
    "hover-card",
    "input",
    "input-group",
    "lightbox",
    "link",
    "marquee",
    "menu",
    "navbar",
    "notification-center",
    "pagination",
    "popover",
    "progress",
    "radio",
    "reveal",
    "select",
    "sheet",
    "skeleton",
    "slider",
    "spinner",
    "sticky-surface",
    "switch",
    "tabs",
    "tag",
    "textarea",
    "time-picker",
    "toggle",
] as const;

const REDUCED_PAGES = ANIMATED_SLUGS.map((slug) => `/components/${slug}/`);

test.describe("prefers-reduced-motion", () => {
    test.use({reducedMotion: "reduce"});

    test("no rendered component keeps a real animation or transition", async ({
        page,
    }) => {
        test.setTimeout(180_000);
        for (const path of REDUCED_PAGES) {
            await page.goto(path, {waitUntil: "domcontentloaded"});

            const reduced = await page.evaluate(
                () => matchMedia("(prefers-reduced-motion: reduce)").matches,
            );
            expect(reduced, `${path}: reduced-motion emulation`).toBe(true);

            const offenders = await page.evaluate(() =>
                Array.from(document.querySelectorAll<HTMLElement>('[class*="aui-"]'))
                    .filter((el) => el.getAttribute("class") !== null)
                    .flatMap((el) => {
                        const style = getComputedStyle(el);
                        const name = el.getAttribute("class") ?? "";
                        const parse = (value: string) =>
                            value.split(",").map((part) => {
                                const time = part.trim();
                                const number = Number.parseFloat(time);
                                return time.endsWith("ms") ? number / 1000 : number;
                            });
                        const found: string[] = [];
                        const animations = style.animationName
                            .split(",")
                            .map((value) => value.trim())
                            .filter((value) => value && value !== "none");
                        if (
                            animations.length > 0 &&
                            Math.max(...parse(style.animationDuration)) > 0.02
                        ) {
                            found.push(
                                `animation ${animations.join(",")} ${style.animationDuration} on .${name}`,
                            );
                        }
                        if (Math.max(...parse(style.transitionDuration)) > 0.02) {
                            found.push(
                                `transition ${style.transitionProperty} ${style.transitionDuration} on .${name}`,
                            );
                        }
                        return found;
                    }),
            );

            expect(offenders, `${path} keeps motion under reduced motion`).toEqual(
                [],
            );
        }
    });

    test("Marquee and Reveal land on their final state", async ({page}) => {
        await page.goto(MARQUEE_PAGE);
        const marquee = page.locator("#demo-marquee-basic .aui-marquee__track");
        await expect(marquee).toHaveCSS("animation-name", "none");
        await expect(
            page.locator("#demo-marquee-basic .aui-marquee__group").nth(1),
        ).toHaveCSS("display", "none");
        // Nothing moves, so the pause switch is not rendered as a control.
        await expect(
            page.locator("#demo-marquee-basic .aui-marquee__pause"),
        ).toHaveCSS("display", "none");

        await page.goto(REVEAL_PAGE);
        await expect(page.locator("#demo-reveal-basic .aui-reveal")).toHaveCSS(
            "animation-name",
            "none",
        );
        await expect(page.locator("#demo-reveal-basic .aui-reveal")).toHaveCSS(
            "opacity",
            "1",
        );
    });

    test("overlays open without a fade or slide", async ({page}) => {
        await page.goto("/components/dialog/");
        await page.locator("#dm-dialog-open").click();
        const dialog = page.locator("#dm-dialog-prefs");
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveCSS("opacity", "1");

        await page.goto("/components/popover/");
        await page.locator(".aui-popover__trigger").first().click();
        await expect(page.locator(".aui-popover__panel").first()).toHaveCSS(
            "opacity",
            "1",
        );

        await page.goto("/components/toast/");
        await page.locator("#dm-toast-default").click();
        await expect(page.locator(".aui-toast")).toHaveCSS("opacity", "1");

        await page.goto("/components/hover-card/");
        await page.locator(".aui-hover-card__trigger").first().focus();
        await expect(page.locator(".aui-hover-card__panel").first()).toHaveCSS(
            "opacity",
            "1",
        );
    });

    test("Button press state is neutralised", async ({page}) => {
        await page.goto(BUTTON_PAGE);
        const button = page.locator(".aui-btn--effect-press").first();
        await button.scrollIntoViewIfNeeded();
        await button.hover();
        await page.mouse.down();

        const state = await button.evaluate((el) => {
            const style = getComputedStyle(el);
            return {
                scale: style.scale,
                durations: style.transitionDuration,
                active: el.matches(":active"),
            };
        });

        expect(state.active, "the button is in its :active state").toBe(true);
        expect(state.scale).toBe("none");
        for (const duration of parseTimes(state.durations)) {
            expect(duration).toBeLessThanOrEqual(0.02);
        }

        await page.mouse.up();
    });
});

test.describe("Button press motion", () => {
    test("scales down while held", async ({page}) => {
        await page.goto(BUTTON_PAGE);
        const button = page.locator(".aui-btn--effect-press").first();
        await button.scrollIntoViewIfNeeded();
        await button.hover();
        await page.mouse.down();
        // The 150ms scale transition should be near its resting press value.
        await page.waitForTimeout(200);

        const scale = await button.evaluate((el) =>
            Number.parseFloat(getComputedStyle(el).scale),
        );
        expect(scale).toBeLessThan(0.99);
        expect(scale).toBeGreaterThan(0.9);

        await page.mouse.up();
    });
});

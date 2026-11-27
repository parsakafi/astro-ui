import {expect, test} from "@playwright/test";

/**
 * Depth carousel: the 3D rail variant of Carousel. The demo lives at
 * /components/carousel/#demo-carousel-depth and is driven by the same
 * scoped script as the scroll-snap variants, so these checks cover the
 * rendered transforms and every navigation path (arrows, dots, keys,
 * drag) plus the reduced-motion contract.
 */
const PAGE = "/components/carousel/";
const ROOT = "#car-depth";

const transitionSeconds = (value: string): number[] =>
    value.split(",").map((part) => {
        const time = part.trim();
        const number = Number.parseFloat(time);
        return time.endsWith("ms") ? number / 1000 : number;
    });

test.describe("depth carousel", () => {
    test("renders a perspective 3D rail with one active card", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);

        await expect(root).toHaveAttribute("data-variant", "depth");
        await expect(root).toHaveAttribute("data-index", "0");
        await expect(root).toHaveCSS("perspective", "1400px");
        await expect(root.locator(".aui-carousel-slide[data-active]")).toHaveCount(1);

        const active = root.locator(".aui-carousel-slide[data-active]");
        await expect(active).toBeVisible();
        // The focus card is the one at Z=0; everything behind recedes.
        expect(await active.evaluate((el) => (el as HTMLElement).style.transform)).toContain(
            "translateZ(0px)",
        );
        const cards = await root.locator(".aui-carousel-slide").evaluateAll((nodes) =>
            nodes.map((node) => ({
                transform: (node as HTMLElement).style.transform,
                opacity: (node as HTMLElement).style.opacity,
            })),
        );
        expect(cards.length).toBe(6);
        expect(cards.some((card) => card.transform.includes("translateZ(-"))).toBe(true);
    });

    test("arrows, dots and the keyboard move the focus", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);

        await root.locator('[data-action="next"]').click();
        await expect(root).toHaveAttribute("data-index", "1");
        await expect(root.locator(".aui-carousel-slide").nth(1)).toHaveAttribute(
            "data-active",
            "",
        );
        await expect(root.locator(".aui-carousel__indicator").nth(1)).toHaveAttribute(
            "aria-selected",
            "true",
        );

        // ArrowLeft goes back through the same focus API.
        await root.locator('[data-action="prev"]').click();
        await expect(root).toHaveAttribute("data-index", "0");

        // Keyboard navigation is horizontal in depth mode.
        await root.locator(".aui-carousel__content").focus();
        await page.keyboard.press("ArrowRight");
        await expect(root).toHaveAttribute("data-index", "1");

        // A dot jumps straight to its slide.
        await root.locator(".aui-carousel__indicator").nth(4).click();
        await expect(root).toHaveAttribute("data-index", "4");
        await expect(root.locator(".aui-carousel__indicator").nth(4)).toHaveAttribute(
            "data-active",
            "true",
        );
    });

    test("dragging with a flick changes the focused card", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);
        const stage = root.locator(".aui-carousel__stage");
        await stage.scrollIntoViewIfNeeded();

        const box = await stage.boundingBox();
        if (!box) throw new Error("depth stage has no layout box");
        const cy = box.y + box.height / 2;
        const cx = box.x + box.width / 2;

        await page.mouse.move(cx, cy);
        await page.mouse.down();
        for (let i = 1; i <= 6; i++) {
            await page.mouse.move(cx - i * 25, cy, {steps: 2});
        }
        await page.mouse.up();

        await expect(root).not.toHaveAttribute("data-index", "0");
    });
});

test.describe("depth carousel reduced motion", () => {
    test.use({reducedMotion: "reduce"});

    test("snaps instantly and keeps transitions off", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);

        const motion = await root.evaluate((el) => {
            const nodes = [
                ...el.querySelectorAll<HTMLElement>(".aui-carousel-slide"),
                ...el.querySelectorAll<HTMLElement>(".aui-carousel__button--overlay"),
                ...el.querySelectorAll<HTMLElement>(".aui-carousel__indicator"),
            ];
            return nodes.map((node) => {
                const style = getComputedStyle(node);
                return {
                    duration: style.transitionDuration,
                    willChange: style.willChange,
                };
            });
        });

        expect(motion.length).toBeGreaterThan(0);
        for (const entry of motion) {
            expect(Math.max(...transitionSeconds(entry.duration))).toBeLessThanOrEqual(0.02);
        }
        for (const entry of motion.slice(0, 6)) {
            expect(entry.willChange).toBe("auto");
        }

        await root.locator('[data-action="next"]').click();
        await expect(root).toHaveAttribute("data-index", "1");
        await page.waitForTimeout(80);

        // No tween is running: the active card is already settled at Z=0.
        const active = root.locator(".aui-carousel-slide[data-active]");
        expect(await active.evaluate((el) => (el as HTMLElement).style.transform)).toContain(
            "translateZ(0px)",
        );
    });
});

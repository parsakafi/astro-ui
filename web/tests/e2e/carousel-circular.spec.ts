import {expect, test} from "@playwright/test";

/**
 * Circular carousel: the arc-rail variant of Carousel. The demo lives at
 * /components/carousel/#demo-carousel-circular and shares the scoped
 * script's navigation with the other variants, so these checks cover the
 * rendered arc transforms and every way of moving the ring.
 */
const PAGE = "/components/carousel/";
const ROOT = "#car-circular";

const rotationOf = (transform: string): number =>
    Number(/\((-?[\d.]+)deg\)/.exec(transform)?.[1] ?? "NaN");

const transitionSeconds = (value: string): number[] =>
    value.split(",").map((part) => {
        const time = part.trim();
        const number = Number.parseFloat(time);
        return time.endsWith("ms") ? number / 1000 : number;
    });

test.describe("circular carousel", () => {
    test("wraps the cards along an arc with one active card", async ({
        page,
    }) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);

        await expect(root).toHaveAttribute("data-variant", "circular");
        await expect(root).toHaveAttribute("data-index", "0");
        await expect(root.locator(".aui-carousel-slide")).toHaveCount(6);
        await expect(root.locator(".aui-carousel-slide[data-active]")).toHaveCount(
            1,
        );

        const cards = await root
            .locator(".aui-carousel-slide")
            .evaluateAll((nodes) =>
                nodes.map((node) => {
                    const style = (node as HTMLElement).style;
                    return { transform: style.transform, opacity: style.opacity };
                }),
            );
        const active = cards[0];
        expect(Math.abs(rotationOf(active.transform))).toBeLessThan(0.001);
        expect(Number(active.opacity)).toBeCloseTo(1, 3);
        // The neighbours are turned with their tangent and offset off-centre.
        expect(cards.some((card) => rotationOf(card.transform) < -0.5)).toBe(true);
        expect(cards.some((card) => rotationOf(card.transform) > 0.5)).toBe(true);
    });

    test("keeps the active card centered in both writing directions", async ({
        page,
    }) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);

        for (const direction of ["ltr", "rtl"]) {
            await page.evaluate((dir) => {
                document.documentElement.dir = dir;
            }, direction);
            await expect(root).toHaveCSS("direction", direction);
            await expect
                .poll(async () =>
                    root.evaluate((el) => {
                        const stage = el.querySelector(".aui-carousel__stage");
                        const card = el.querySelector(
                            ".aui-carousel-slide[data-active]",
                        );
                        if (!stage || !card) return Number.POSITIVE_INFINITY;
                        const stageRect = stage.getBoundingClientRect();
                        const cardRect = card.getBoundingClientRect();
                        return Math.abs(
                            cardRect.x +
                                cardRect.width / 2 -
                                (stageRect.x + stageRect.width / 2),
                        );
                    }),
                )
                .toBeLessThanOrEqual(1);
        }
    });

    test("arrows, dots and the keyboard move the focus", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);

        await root.locator('[data-action="next"]').click();
        await expect(root).toHaveAttribute("data-index", "1");
        await expect(
            root.locator(".aui-carousel__indicator").nth(1),
        ).toHaveAttribute("aria-selected", "true");

        await root.locator('[data-action="prev"]').click();
        await expect(root).toHaveAttribute("data-index", "0");

        await root.locator(".aui-carousel__content").focus();
        await page.keyboard.press("ArrowRight");
        await expect(root).toHaveAttribute("data-index", "1");

        await root.locator(".aui-carousel__indicator").nth(4).click();
        await expect(root).toHaveAttribute("data-index", "4");
    });

    test("dragging with a flick spins the ring and settles", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);
        const stage = root.locator(".aui-carousel__stage");
        await stage.scrollIntoViewIfNeeded();

        const box = await stage.boundingBox();
        if (!box) throw new Error("circular stage has no layout box");
        const cy = box.y + box.height / 2;
        const cx = box.x + box.width / 2;

        await page.mouse.move(cx, cy);
        await page.mouse.down();
        for (let i = 1; i <= 6; i++) {
            await page.mouse.move(cx - i * 28, cy, { steps: 2 });
        }
        await page.mouse.up();

        await expect(root).not.toHaveAttribute("data-index", "0");
    });
});

test.describe("circular carousel reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("snaps instantly with transitions off", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);

        const motion = await root.evaluate((el) => {
            const nodes = [
                ...el.querySelectorAll<HTMLElement>(".aui-carousel-slide"),
                ...el.querySelectorAll<HTMLElement>(".aui-carousel__button--overlay"),
                ...el.querySelectorAll<HTMLElement>(".aui-carousel__indicator"),
            ];
            return nodes.map((node) => ({
                duration: getComputedStyle(node).transitionDuration,
                willChange: getComputedStyle(node).willChange,
            }));
        });

        expect(motion.length).toBeGreaterThan(0);
        for (const entry of motion) {
            expect(
                Math.max(...transitionSeconds(entry.duration)),
            ).toBeLessThanOrEqual(0.02);
        }
        for (const entry of motion.slice(0, 6)) {
            expect(entry.willChange).toBe("auto");
        }

        await root.locator('[data-action="next"]').click();
        await expect(root).toHaveAttribute("data-index", "1");
        await page.waitForTimeout(80);

        const active = root.locator(".aui-carousel-slide[data-active]");
        const transform = await active.evaluate(
            (el) => (el as HTMLElement).style.transform,
        );
        expect(Math.abs(rotationOf(transform))).toBeLessThan(0.001);
    });
});

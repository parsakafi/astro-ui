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
    test("renders a perspective 3D rail with one active card", async ({
        page,
    }) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);

        await expect(root).toHaveAttribute("data-variant", "depth");
        await expect(root).toHaveAttribute("data-index", "0");
        // A ring has no ends: depth wraps even though the demo omits `loop`.
        await expect(root).toHaveAttribute("data-loop", "true");
        await expect(root).toHaveCSS("perspective", "1400px");
        await expect(root.locator(".aui-carousel-slide[data-active]")).toHaveCount(
            1,
        );

        const active = root.locator(".aui-carousel-slide[data-active]");
        await expect(active).toBeVisible();
        // The focus card is the one at Z=0; everything behind recedes.
        expect(
            await active.evaluate((el) => (el as HTMLElement).style.transform),
        ).toContain("translateZ(0px)");
        const cards = await root
            .locator(".aui-carousel-slide")
            .evaluateAll((nodes) =>
                nodes.map((node) => ({
                    transform: (node as HTMLElement).style.transform,
                    opacity: (node as HTMLElement).style.opacity,
                })),
            );
        expect(cards.length).toBe(6);
        expect(cards.some((card) => card.transform.includes("translateZ(-"))).toBe(
            true,
        );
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
        await expect(root.locator(".aui-carousel-slide").nth(1)).toHaveAttribute(
            "data-active",
            "",
        );
        await expect(
            root.locator(".aui-carousel__indicator").nth(1),
        ).toHaveAttribute("aria-selected", "true");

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
        await expect(
            root.locator(".aui-carousel__indicator").nth(4),
        ).toHaveAttribute("data-active", "true");
    });

    test("the active dot is the 20px bar, not a scaled dot", async ({page}) => {
        await page.goto(PAGE);
        const dot = page.locator(
            `${ROOT} .aui-carousel__indicator[data-active="true"]`,
        );

        await expect(dot).toHaveCSS("transform", "none");
        const box = await dot.boundingBox();
        if (!box) throw new Error("active indicator has no layout box");
        expect(box.width).toBeCloseTo(20, 0);
        expect(box.height).toBeCloseTo(8, 0);
    });

    test("a release outside the rail leaves no stale drag", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);
        const stage = root.locator(".aui-carousel__stage");
        const errors: Error[] = [];
        page.on("pageerror", (error) => errors.push(error));
        await stage.scrollIntoViewIfNeeded();

        const box = await stage.boundingBox();
        if (!box) throw new Error("depth stage has no layout box");
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        const card = root.locator(".aui-carousel-slide").first();
        const before = await card.evaluate(
            (el) => (el as HTMLElement).style.transform,
        );

        // Press, stay under the 4px drag threshold, release above the rail.
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        await page.mouse.move(cx + 2, cy);
        await page.mouse.move(cx + 2, box.y - 120, { steps: 3 });
        await page.mouse.up();

        // Hover back over the rail with no button held: it must not drag.
        await page.mouse.move(cx + 120, cy);
        await page.waitForTimeout(150);

        expect(
            await card.evaluate((el) => (el as HTMLElement).style.transform),
        ).toBe(before);
        await expect(root).toHaveAttribute("data-index", "0");
        expect(errors).toEqual([]);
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
            await page.mouse.move(cx - i * 25, cy, { steps: 2 });
        }
        await page.mouse.up();

        await expect(root).not.toHaveAttribute("data-index", "0");
    });

    test("a horizontal wheel moves the rail after its debounce", async ({
        page,
    }) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);
        const stage = root.locator(".aui-carousel__stage");
        await stage.scrollIntoViewIfNeeded();

        const box = await stage.boundingBox();
        if (!box) throw new Error("depth stage has no layout box");

        // The cards track the wheel at once, but the snap waits 130ms so a
        // stream of trackpad events settles into one card.
        const immediate = await page.evaluate(() => {
            const el = document.querySelector("#car-depth") as HTMLElement;
            const card = el.querySelector(".aui-carousel-slide") as HTMLElement;
            const beforeIndex = el.dataset.index;
            const beforeTransform = card.style.transform;
            el.dispatchEvent(
                new WheelEvent("wheel", {
                    deltaX: 200,
                    deltaY: 0,
                    bubbles: true,
                    cancelable: true,
                }),
            );
            return {
                beforeIndex,
                afterIndex: el.dataset.index,
                moved: card.style.transform !== beforeTransform,
            };
        });
        expect(immediate.afterIndex).toBe(immediate.beforeIndex);
        expect(immediate.moved).toBe(true);
        await expect(root).toHaveAttribute("data-index", "1");

        // A real wheel over the stage takes it to the next card, not further.
        // Let the first snap finish so the wheel starts from a settled card.
        await page.waitForTimeout(900);
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.wheel(240, 0);
        await expect(root).toHaveAttribute("data-index", "2");
    });

    test("clicking a side card focuses it", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);
        const side = root.locator(".aui-carousel-slide").nth(1);
        await side.scrollIntoViewIfNeeded();

        // A receding card sits behind the content layer in 3D, so that layer
        // must not intercept clicks meant for the card.
        expect(
            await root
                .locator(".aui-carousel__content")
                .evaluate((el) => getComputedStyle(el).pointerEvents),
        ).toBe("none");

        // Headless Chromium does not reliably hit-test cards projected behind
        // the content plane, so send the click to the card element itself.
        await side.evaluate((el) => (el as HTMLElement).click());

        await expect(root).toHaveAttribute("data-index", "1");
        await expect
            .poll(async () =>
                side.evaluate((el) => (el as HTMLElement).style.transform),
            )
            .toContain("translateX(0px)");
    });

    test("wraps past both ends with the keyboard", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);
        await root.locator(".aui-carousel__content").focus();

        await page.keyboard.press("ArrowLeft");
        await expect(root).toHaveAttribute("data-index", "5");

        await page.keyboard.press("ArrowRight");
        await expect(root).toHaveAttribute("data-index", "0");
    });

    test("clamps the card scale in a narrow container", async ({page}) => {
        await page.goto(PAGE);
        const root = page.locator(ROOT);
        const card = root.locator(".aui-carousel-slide").first();

        const original = await page.evaluate(() => {
            const el = document.querySelector("#car-depth") as HTMLElement;
            const value = el.style.getPropertyValue("inline-size");
            el.style.setProperty("inline-size", "150px");
            return value;
        });

        await expect
            .poll(async () => card.evaluate((el) => el.style.transform))
            .toContain("scale(0.4)");

        await page.evaluate((value) => {
            (document.querySelector("#car-depth") as HTMLElement).style.setProperty(
                "inline-size",
                value,
            );
        }, original);
        await expect
            .poll(async () => card.evaluate((el) => el.style.transform))
            .toContain("scale(1)");
    });

    test("carousel:set drives it like the buttons do", async ({page}) => {
        await page.goto(PAGE);
        const result = await page.evaluate(async () => {
            const el = document.querySelector("#car-depth") as HTMLElement;
            const changes: number[] = [];
            el.addEventListener("carousel:change", (event) => {
                changes.push((event as CustomEvent<{ index: number }>).detail.index);
            });
            el.dispatchEvent(
                new CustomEvent("carousel:set", {
                    detail: { index: 3 },
                    bubbles: true,
                }),
            );
            await new Promise((resolve) => setTimeout(resolve, 900));
            const afterIndex = el.dataset.index;
            el.dispatchEvent(
                new CustomEvent("carousel:set", {
                    detail: { action: "next" },
                    bubbles: true,
                }),
            );
            await new Promise((resolve) => setTimeout(resolve, 900));
            return { changes, afterIndex, afterNext: el.dataset.index };
        });

        expect(result).toEqual({
            changes: [3, 4],
            afterIndex: "3",
            afterNext: "4",
        });
    });

    test("autoplay stops after a drag or a key press", async ({page}) => {
        // The docs demo has autoplay off; serve the same page with autoplay
        // turned on for the depth instance only.
        await page.route("**/components/carousel/", async (route) => {
            const response = await route.fetch();
            const body = (await response.text()).replace(
                /"uid":"car-depth"([\s\S]*?)"autoplayStopsOnInteraction"/,
                (_match, middle: string) =>
                    `"uid":"car-depth"${middle
                        .replace('"autoplay":false', '"autoplay":true')
                        .replace(
                            '"interval":4000',
                            '"interval":1200',
                        )}"autoplayStopsOnInteraction"`,
            );
            await route.fulfill({response, body});
        });

        await page.goto(PAGE);
        const root = page.locator(ROOT);
        const index = async () => Number(await root.getAttribute("data-index"));
        await expect.poll(index, { timeout: 6000 }).toBeGreaterThan(0);

        const stage = root.locator(".aui-carousel__stage");
        await stage.scrollIntoViewIfNeeded();
        const box = await stage.boundingBox();
        if (!box) throw new Error("depth stage has no layout box");
        const cy = box.y + box.height / 2;
        const cx = box.x + box.width / 2;

        await page.mouse.move(cx, cy);
        await page.mouse.down();
        for (let i = 1; i <= 5; i++) {
            await page.mouse.move(cx - i * 30, cy, { steps: 2 });
        }
        await page.mouse.up();
        await page.mouse.move(10, 10);

        const afterDrag = await index();
        await page.waitForTimeout(2800);
        expect(await index()).toBe(afterDrag);

        // A second load: the key path must halt autoplay too.
        await page.reload();
        await expect.poll(index, { timeout: 6000 }).toBeGreaterThan(0);
        await root.locator(".aui-carousel__content").focus();
        await page.keyboard.press("ArrowRight");
        const afterKey = await index();
        await page.locator("h1").first().click();
        await page.waitForTimeout(2800);
        expect(await index()).toBe(afterKey);
    });
});

test.describe("depth carousel reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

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

        // No tween is running: the active card is already settled at Z=0.
        const active = root.locator(".aui-carousel-slide[data-active]");
        expect(
            await active.evaluate((el) => (el as HTMLElement).style.transform),
        ).toContain("translateZ(0px)");
    });
});

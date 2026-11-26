import {type ComponentMeta, common, t} from "./types";

export const reveal: ComponentMeta = {
    slug: "reveal",
    name: "Reveal",
    description: "Zero-JS entrance animation wrapper: fade, slide, zoom or blur any content in.",
    overview:
        "Reveal animates its children in — fade, slide, zoom or blur — using the motion tokens for timing, distance and easing. It ships no JavaScript: the animation is CSS, and `trigger=\"view\"` swaps the document timeline for a scroll-driven one where the browser supports it. That mode is scroll-linked, not one-shot: progress follows the element as it enters the viewport, so a reveal can rest mid-fade and it reverses when you scroll back. `trigger=\"load\"` (the default) is the one-shot entrance. Only opacity and transforms move, so the content is in the DOM and the accessibility tree from the first byte, and reduced-motion users get the final state immediately.",
    importPath: "@parsakafi/astro-ui",
    exportName: "Reveal",
    category: "layout",
    js: false,
    usage:
        `---\nimport { Reveal, Card } from "@parsakafi/astro-ui";\n---\n\n<Reveal animation="fade-up" delay={120}>\n  <Card><p>Any content can reveal in.</p></Card>\n</Reveal>`,
    features: [
        "7 animations: fade, four slide directions, zoom, blur",
        "Distance, duration and delay from the motion tokens",
        "load (one-shot) or scroll-linked (view()) trigger",
        "Zero JS — plain CSS animation",
        "Honors prefers-reduced-motion with the final state",
    ],
    a11y: [
        "Only opacity, translate, scale and filter animate — the content is never removed from the DOM or the accessibility tree",
        "`prefers-reduced-motion: reduce` renders the final state with no animation",
        "Scroll-driven mode degrades to an on-load reveal where `animation-timeline` is unsupported, so content never stays hidden",
    ],
    demos: [
        {
            id: "basic",
            title: "Basic",
            code: `<Reveal animation="fade-up">\n  <Card><p>Any block can reveal — cards, headings, whole sections.</p></Card>\n</Reveal>`,
        },
        {
            id: "directions",
            title: "Directions & stagger",
            code: `<Reveal animation="fade-left" distance="sm">\n  <Card size="sm"><p>From the right.</p></Card>\n</Reveal>\n<Reveal animation="fade-right" distance="sm" delay={80}>\n  <Card size="sm"><p>From the left, 80ms later.</p></Card>\n</Reveal>\n<Reveal animation="zoom" delay={160}>\n  <Card size="sm"><p>Zoom, 160ms later.</p></Card>\n</Reveal>\n<Reveal animation="blur" delay={240}>\n  <Card size="sm"><p>Blur, 240ms later.</p></Card>\n</Reveal>`,
        },
        {
            id: "on-scroll",
            title: "On scroll",
            code: `<Reveal trigger="view" animation="fade-up">\n  <Card><p>Follows its position in the viewport: it rests mid-fade and reverses on scroll back.</p></Card>\n</Reveal>`,
        },
    ],
    props: [
        t(
            "animation",
            `"fade" | "fade-up" | "fade-down" | "fade-left" | "fade-right" | "zoom" | "blur"`,
            `"fade-up"`,
            "Entrance animation style.",
        ),
        t("distance", `"sm" | "md" | "lg"`, `"md"`, "Travel distance for slide animations (motion tokens)."),
        t("duration", `"fast" | "normal" | "slow" | "slower" | number`, `"normal"`, "Duration token, or milliseconds."),
        t("delay", "number", "0", "Delay in milliseconds — stagger a list with it. Applies to the load trigger."),
        t("trigger", `"load" | "view"`, `"load"`, "One-shot on load, or scroll-linked through the viewport (not one-shot: it rests mid-fade and reverses on scroll back)."),
        t("as", `"div" | "span" | "section" | "li" | "figure"`, `"div"`, "Wrapper element."),
        ...common(false),
    ],
    slots: [{name: "default", description: "Content that animates in."}],
    faq: [
        {
            q: "Does this hide content from search engines or screen readers?",
            a: "No. The markup is ordinary content; only opacity and transforms animate. Without CSS the content is visible, and Reduced Motion renders the final state.",
        },
        {
            q: "How does trigger=\"view\" work without JavaScript?",
            a: "It uses CSS scroll-driven animations (animation-timeline: view()). Browsers without them keep the document timeline, so the element reveals on load instead of waiting for a scroll that may never be tracked.",
        },
        {
            q: "How do I replay an entrance?",
            a: "It is a CSS animation, so restart it from script: `el.getAnimations().forEach((a) => { a.cancel(); a.play(); })`, which re-applies the `delay` too — or simply re-insert the element. The demos use a Replay button for this. Under `trigger=\"view\"` there is nothing to replay: scroll back to rewind it.",
        },
        {
            q: "Does trigger=\"view\" play once?",
            a: "No. It is scroll-linked, not a one-shot trigger: the animation's progress is tied to the element's position in the viewport, so it can sit frozen mid-fade while scrolling is paused and it runs backwards when you scroll back up. Use trigger=\"load\" (the default) for an entrance that plays once, or an IntersectionObserver island if you need scroll-triggered play-once.",
        },
        {
            q: "Can I stagger a list?",
            a: "Yes — set an increasing delay per item. If the list comes from data, `delay={index * 60}` (the --ui-motion-stagger token is 60ms).",
        },
    ],
    since: "0.4.0",
    new: true,
    related: ["card", "marquee"],
};

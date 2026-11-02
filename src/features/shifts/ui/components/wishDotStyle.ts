import type { WishAnswer } from "@/features/shifts/domain/wishCalendar"

// The three answer colours come from the design (green, yellow) and the app's maroon
// (tab-active). The green and yellow have no token in global.css yet, so they are literal
// here, in this one file. "Not set" is white with a border.
const DOT_CLASS: Record<WishAnswer | "none", string> = {
    vil: "border-[#3E9B53] bg-[#3E9B53]",
    kan: "border-[#E9B824] bg-[#E9B824]",
    nei: "border-tab-active bg-tab-active",
    none: "border-border bg-surface",
}

export const getWishDotClass = (answer: string | null): string =>
    answer !== null && Object.hasOwn(DOT_CLASS, answer)
        ? DOT_CLASS[answer as WishAnswer]
        : DOT_CLASS.none

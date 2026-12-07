import type { WishAnswer } from "@/features/shifts/domain/wishCalendar"

// The three answer colours use the semantic tokens in global.css: want is success
// (green), can is warning (yellow), cannot is the app's maroon. "Not set" is white with a
// border.
const DOT_CLASS: Record<WishAnswer | "none", string> = {
    want: "border-state-success bg-state-success",
    can: "border-state-warning bg-state-warning",
    cannot: "border-tab-active bg-tab-active",
    none: "border-border bg-surface",
}

export const getWishDotClass = (answer: string | null): string =>
    answer !== null && Object.hasOwn(DOT_CLASS, answer)
        ? DOT_CLASS[answer as WishAnswer]
        : DOT_CLASS.none

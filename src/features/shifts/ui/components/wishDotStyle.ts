import type { WishAnswer } from "@/features/shifts/domain/wishCalendar"

// Traffic lights: want is green, can is yellow, cannot is red. "Not set" is white with a
// grey border.
const DOT_CLASS: Record<WishAnswer | "none", string> = {
    want: "border-state-success bg-state-success",
    can: "border-state-caution bg-state-caution",
    cannot: "border-state-danger bg-state-danger",
    none: "border-border bg-surface",
}

export const getWishDotClass = (answer: string | null): string =>
    answer !== null && Object.hasOwn(DOT_CLASS, answer)
        ? DOT_CLASS[answer as WishAnswer]
        : DOT_CLASS.none

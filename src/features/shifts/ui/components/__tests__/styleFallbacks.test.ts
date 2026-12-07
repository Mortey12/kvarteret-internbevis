import { getRequirementStyle } from "@/features/shifts/ui/components/requirementStyle"
import { getWishDotClass } from "@/features/shifts/ui/components/wishDotStyle"

describe("style lookups", () => {
    it("styles refusals and warnings", () => {
        expect(getRequirementStyle("warn").textClass).toBe("text-state-warning")
        expect(getRequirementStyle("block").textClass).toBe("text-state-danger")
    })

    it("gives unknown wish answers the not-set look", () => {
        expect(getWishDotClass("want")).toBe("border-state-success bg-state-success")
        expect(getWishDotClass("maybe")).toBe("border-border bg-surface")
        expect(getWishDotClass("toString")).toBe("border-border bg-surface")
        expect(getWishDotClass(null)).toBe("border-border bg-surface")
    })
})

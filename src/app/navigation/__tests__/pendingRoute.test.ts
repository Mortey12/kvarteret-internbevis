import { consumePendingRoute, setPendingRoute } from "@/app/navigation/pendingRoute"

describe("pendingRoute", () => {
    it("gives the kept link once", () => {
        setPendingRoute({ pathname: "/(tabs)/skift", params: { tab: "open" } })
        expect(consumePendingRoute()).toEqual({
            pathname: "/(tabs)/skift",
            params: { tab: "open" },
        })
        expect(consumePendingRoute()).toBeNull()
    })
})

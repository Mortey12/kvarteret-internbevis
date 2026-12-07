jest.mock("@expo/vector-icons", () => ({ MaterialIcons: () => null }))
const mockSetParams = jest.fn()
const mockDismissTo = jest.fn()
const mockParams = { value: {} as Record<string, string | undefined> }
jest.mock("expo-router", () => {
    const { useEffect } = require("react")
    return {
        Redirect: () => null,
        useRouter: () => ({ setParams: mockSetParams, dismissTo: mockDismissTo }),
        useLocalSearchParams: () => mockParams.value,
        // Runs like a focused screen: the effect on mount, its cleanup on unmount.
        useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
    }
})
jest.mock("@/app/providers/SessionProvider", () => ({ useSession: () => ({ user: { id: 1 } }) }))
jest.mock("@/shared/ui/DashboardShellLayout", () => ({
    DashboardShellLayout: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock("@/features/shifts/vm/useShiftsQueries", () => ({
    useShiftGroups: () => ({
        isPending: false,
        isError: false,
        data: [{ group_id: 7, name: "Stjernesalen" }],
    }),
    usePlacements: () => ({ data: [] }),
}))
jest.mock("@/features/shifts/ui/components/OpenShiftsList", () => {
    const { Text } = require("react-native")
    return {
        OpenShiftsList: ({ notice }: { notice: string | null }) => (
            <Text>{`open-list:${notice ?? ""}`}</Text>
        ),
    }
})
jest.mock("@/features/shifts/ui/components/WishCalendarPanel", () => {
    const { Text } = require("react-native")
    return { WishCalendarPanel: () => <Text>wish-calendar</Text> }
})
jest.mock("@/features/shifts/ui/components/MyShiftsList", () => {
    const { Text } = require("react-native")
    return {
        MyShiftsList: ({ notice }: { notice: string | null }) => (
            <Text>{`mine-list:${notice ?? ""}`}</Text>
        ),
    }
})
const mockDone = { call: null as null | ((notice: string) => void) }
jest.mock("@/features/shifts/ui/screens/PlaceDetailScreen", () => ({
    PlaceDetailScreen: ({ onDone }: { onDone: (notice: string) => void }) => {
        mockDone.call = onDone
        return null
    },
}))

import { render, screen } from "@testing-library/react-native"
import SkiftTabRoute from "@/routes/(tabs)/skift"
import ShiftPlaceRoute from "@/routes/shift/[placeId]"

describe("taking or asking for a place", () => {
    beforeEach(() => {
        mockParams.value = {}
        mockDismissTo.mockClear()
    })

    it("goes to Mine after taking a place", () => {
        mockParams.value = { placeId: "7" }
        render(<ShiftPlaceRoute />)

        mockDone.call?.("taken")

        expect(mockDismissTo).toHaveBeenCalledWith({
            pathname: "/(tabs)/skift",
            params: { tab: "mine", notice: "taken" },
        })
    })

    it("stays on Ledige after asking for a shift", () => {
        mockParams.value = { placeId: "7" }
        render(<ShiftPlaceRoute />)

        mockDone.call?.("requested")

        expect(mockDismissTo).toHaveBeenCalledWith({
            pathname: "/(tabs)/skift",
            params: { tab: "open", notice: "requested" },
        })
    })

    it("switches an already mounted Skift tab, shows the notice and clears the params", () => {
        const view = render(<SkiftTabRoute />)
        expect(screen.getByText("wish-calendar")).toBeTruthy()

        mockParams.value = { tab: "open", notice: "requested" }
        view.rerender(<SkiftTabRoute />)

        expect(screen.getByText("open-list:requested")).toBeTruthy()
        expect(mockSetParams).toHaveBeenCalledWith({ tab: undefined, notice: undefined })
    })

    it("ignores a notice it does not know", () => {
        mockParams.value = { tab: "mine", notice: "<script>" }
        render(<SkiftTabRoute />)
        expect(screen.getByText("mine-list:")).toBeTruthy()
    })

    it("does not show the notice again after leaving the tab", () => {
        mockParams.value = { tab: "open", notice: "requested" }
        const first = render(<SkiftTabRoute />)
        first.unmount()
        mockParams.value = {}

        render(<SkiftTabRoute />)

        expect(screen.getByText("wish-calendar")).toBeTruthy()
    })
})

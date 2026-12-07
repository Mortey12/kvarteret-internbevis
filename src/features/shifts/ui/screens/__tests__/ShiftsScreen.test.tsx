jest.mock("@/shared/theme/use-theme-runtime-colors", () => ({
    useThemeRuntimeColors: () => ({ textPrimary: "#111" }),
}))
jest.mock("@/shared/ui/DashboardShellLayout", () => ({
    DashboardShellLayout: ({ children }: { children: unknown }) => children,
}))
jest.mock("@/features/shifts/ui/components/OpenShiftsList", () => {
    const { Text } = require("react-native")
    return {
        OpenShiftsList: ({ dayLink }: { dayLink?: { day: string; barName?: string } | null }) => (
            <Text>{dayLink ? `open-list:${dayLink.day}:${dayLink.barName}` : "open-list"}</Text>
        ),
    }
})
jest.mock("@/features/shifts/ui/components/MyShiftsList", () => {
    const { Text } = require("react-native")
    return { MyShiftsList: () => <Text>mine-list</Text> }
})
jest.mock("@/features/shifts/ui/components/WishCalendarPanel", () => {
    const { Text } = require("react-native")
    return { WishCalendarPanel: () => <Text>wish-calendar</Text> }
})
const mockGroups = { value: [] as unknown[] }
jest.mock("@/features/shifts/vm/useShiftsQueries", () => ({
    useShiftGroups: () => ({ isPending: false, isError: false, data: mockGroups.value }),
    usePlacements: () => ({
        data: [
            { ends_at: "2999-01-01T02:00:00Z" },
            { ends_at: "2999-01-02T02:00:00Z" },
            { ends_at: "2000-01-01T02:00:00Z" },
        ],
    }),
}))

import { fireEvent, render, screen } from "@testing-library/react-native"
import { ShiftsScreen } from "@/features/shifts/ui/screens/ShiftsScreen"

describe("ShiftsScreen", () => {
    beforeEach(() => {
        mockGroups.value = [{ group_id: 7, name: "Stjernesalen" }]
    })

    it("says so, without an error, when none of the person's bars use Skiftlista", () => {
        mockGroups.value = []
        render(<ShiftsScreen />)
        expect(screen.getByText("Ingen av barene dine bruker Skiftlista ennå.")).toBeTruthy()
        expect(screen.queryByText("mine-list")).toBeNull()
    })

    it("opens on Ønsker, counts upcoming shifts on Mine, and switches tabs", () => {
        render(<ShiftsScreen />)
        expect(screen.getByText("wish-calendar")).toBeTruthy()
        expect(screen.getByText("Mine (2)")).toBeTruthy()

        fireEvent.press(screen.getByText("Mine (2)"))
        expect(screen.getByText("mine-list")).toBeTruthy()
        fireEvent.press(screen.getByText("Ledige"))
        expect(screen.getByText("open-list")).toBeTruthy()
    })

    it("opens a leader's day link on Ledige, with the bar's name", () => {
        render(<ShiftsScreen requestedTab="open" requestedBar="7" requestedDay="2026-12-08" />)
        expect(screen.getByText("open-list:2026-12-08:Stjernesalen")).toBeTruthy()
    })

    it("ignores a day link that is not valid", () => {
        render(<ShiftsScreen requestedTab="open" requestedBar="7" requestedDay="i morgen" />)
        expect(screen.getByText("open-list")).toBeTruthy()
    })

    it("follows a requested tab and ignores unknown ones", () => {
        const view = render(<ShiftsScreen requestedTab="mine" />)
        expect(screen.getByText("mine-list")).toBeTruthy()
        view.rerender(<ShiftsScreen requestedTab="courses" />)
        expect(screen.getByText("mine-list")).toBeTruthy()
    })
})

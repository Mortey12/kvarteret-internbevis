jest.mock("@/shared/theme/use-theme-runtime-colors", () => ({
    useThemeRuntimeColors: () => ({ textPrimary: "#111", textSecondary: "#666", surface: "#fff" }),
}))
const mockPush = jest.fn()
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }))
const mockPlaces = { value: [] as unknown[] }
const mockDays: number[] = []
jest.mock("@/features/shifts/vm/useShiftsQueries", () => ({
    useFreePlaces: (days: number) => {
        mockDays.push(days)
        return {
            isPending: false,
            isError: false,
            isFetching: false,
            data: mockPlaces.value,
            refetch: jest.fn(),
        }
    },
}))

import { fireEvent, render, screen } from "@testing-library/react-native"
import { OpenShiftsList } from "@/features/shifts/ui/components/OpenShiftsList"

const place = (overrides: Record<string, unknown> = {}) => ({
    place_id: 3,
    place_kind: "skjenker",
    shift_id: 1,
    group_id: 7,
    title: "Kveldsskift",
    venue: "Stjernesalen",
    starts_at: "2999-01-15T19:00:00Z",
    ends_at: "2999-01-16T02:00:00Z",
    free: 2,
    allowed: true,
    refusals: [],
    action: "take",
    requested: false,
    ...overrides,
})

describe("OpenShiftsList", () => {
    beforeEach(() => {
        mockPush.mockClear()
        mockDays.length = 0
    })

    it("says what the person can do with each place", () => {
        mockPlaces.value = [
            place(),
            place({ place_id: 4, title: "Dagskift", action: "request" }),
            place({ place_id: 5, title: "Lunsj", action: "request", requested: true }),
            place({
                place_id: 6,
                title: "Kjøkken",
                action: null,
                allowed: false,
                refusals: [{ code: "age_requirement_not_met", data: { min_age: 20 } }],
            }),
        ]
        render(<OpenShiftsList />)
        expect(screen.getAllByText("Stjernesalen · Skjenker · 2 ledig")).toHaveLength(4)
        expect(screen.getByText("Du kan ta plassen")).toBeTruthy()
        expect(screen.getByText("Du kan spørre om skiftet")).toBeTruthy()
        expect(screen.getByText("Du har spurt om skiftet")).toBeTruthy()
        expect(screen.getByText("Stedet krever at du er 20 år.")).toBeTruthy()
    })

    it("shows only the linked bar's places on the linked day, and all on request", () => {
        mockPlaces.value = [
            place(),
            place({
                place_id: 4,
                title: "Dagskift",
                starts_at: "2999-01-16T10:00:00Z",
                ends_at: "2999-01-16T16:00:00Z",
            }),
            place({ place_id: 5, title: "Annen bar", group_id: 8 }),
        ]
        const onShowAll = jest.fn()
        render(
            <OpenShiftsList
                dayLink={{ groupId: 7, day: "2999-01-15", barName: "Stjernesalen" }}
                onShowAll={onShowAll}
            />,
        )
        expect(screen.getByText("Kveldsskift")).toBeTruthy()
        expect(screen.queryByText("Dagskift")).toBeNull()
        expect(screen.queryByText("Annen bar")).toBeNull()
        expect(screen.queryByText("Vis flere datoer")).toBeNull()
        // The day is far ahead, so the longest window is asked for.
        expect(mockDays[mockDays.length - 1]).toBe(62)

        fireEvent.press(screen.getByText("Vis alle"))
        expect(onShowAll).toHaveBeenCalled()
    })

    it("says so when the linked day has no free places left", () => {
        mockPlaces.value = [place()]
        render(<OpenShiftsList dayLink={{ groupId: 7, day: "2999-01-20" }} />)
        expect(screen.getByText("Ingen ledige plasser den dagen nå.")).toBeTruthy()
    })

    it("opens the place", () => {
        mockPlaces.value = [place()]
        render(<OpenShiftsList />)
        fireEvent.press(screen.getByText("Kveldsskift"))
        expect(mockPush).toHaveBeenCalledWith({
            pathname: "/shift/[placeId]",
            params: { placeId: "3" },
        })
    })

    it("asks for more days, up to the server's limit", () => {
        mockPlaces.value = []
        render(<OpenShiftsList />)
        expect(screen.getByText("Ingen ledige skift akkurat nå.")).toBeTruthy()
        fireEvent.press(screen.getByText("Vis flere datoer"))
        expect(mockDays.at(-1)).toBe(28)
    })
})

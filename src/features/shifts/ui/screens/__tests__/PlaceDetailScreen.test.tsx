jest.mock("@expo/vector-icons", () => ({ MaterialIcons: () => null }))
jest.mock("@/shared/theme/use-theme-runtime-colors", () => ({
    useThemeRuntimeColors: () => ({
        textPrimary: "#111",
        textSecondary: "#666",
        surface: "#fff",
        androidCardGroupedSurface: "#fff",
        androidCardElevatedSurface: "#fff",
        androidActionSurface: "#fff",
        androidSurfaceOutline: "#111",
        editorialInk: "#111",
        stateDanger: "#d00",
    }),
}))
jest.mock("@/shared/ui/DashboardShellLayout", () => ({
    DashboardShellLayout: ({ children }: { children: unknown }) => children,
}))
const mockPerform = jest.fn()
jest.mock("@/features/shifts/vm/useShiftActions", () => ({
    useShiftActions: () => ({ perform: mockPerform, isBusy: false, feedback: null }),
}))
const mockPlace = { value: null as unknown }
const mockCheck = { value: undefined as unknown }
const mockCheckWanted = jest.fn()
jest.mock("@/features/shifts/vm/useShiftsQueries", () => ({
    useCachedFreePlace: () => mockPlace.value,
    usePlaceCheck: (_placeId: number, wanted: boolean) => {
        mockCheckWanted(wanted)
        return { isError: false, data: wanted ? mockCheck.value : undefined }
    },
}))

import { fireEvent, render, screen } from "@testing-library/react-native"
import { PlaceDetailScreen } from "@/features/shifts/ui/screens/PlaceDetailScreen"

const place = (overrides: Record<string, unknown> = {}) => ({
    place_id: 3,
    place_kind: "skjenker",
    shift_id: 1,
    group_id: 7,
    title: "Kveldsskift",
    venue: "Stjernesalen",
    starts_at: "2027-01-15T19:00:00Z",
    ends_at: "2027-01-16T02:00:00Z",
    free: 1,
    allowed: true,
    refusals: [],
    action: "take",
    requested: false,
    ...overrides,
})

// Runs the action perform() got, and its onSuccess, as a successful request would.
const succeed = async (repository: Record<string, jest.Mock>) => {
    const action = mockPerform.mock.calls[0][0]
    await action.run(repository)
    action.onSuccess()
    return action
}

describe("PlaceDetailScreen", () => {
    beforeEach(() => {
        mockPerform.mockReset()
        mockCheckWanted.mockReset()
        mockCheck.value = undefined
    })

    it("takes a place in the person's own bar", async () => {
        mockPlace.value = place()
        mockCheck.value = {
            allowed: true,
            refusals: [],
            warnings: [{ code: "multiple_shifts_in_week", severity: "info", data: {} }],
        }
        const onDone = jest.fn()
        render(<PlaceDetailScreen placeId={3} onDone={onDone} />)
        expect(screen.getByText("fredag 15. januar · 20:00–03:00")).toBeTruthy()
        expect(screen.getByText("Du har flere skift denne uka.")).toBeTruthy()

        fireEvent.press(screen.getByText("Ta plassen"))
        const takePlace = jest.fn()
        await succeed({ takePlace })
        expect(takePlace).toHaveBeenCalledWith(3)
        expect(onDone).toHaveBeenCalledWith("taken")
    })

    it("asks for a shift elsewhere, showing why a leader must decide", async () => {
        mockPlace.value = place({
            action: "request",
            allowed: false,
            refusals: [{ code: "not_in_pool", data: {} }],
        })
        const onDone = jest.fn()
        render(<PlaceDetailScreen placeId={3} onDone={onDone} />)
        expect(screen.getByText("Skiftet er i en annen bar.")).toBeTruthy()
        expect(screen.getByText("⚠")).toBeTruthy()

        fireEvent.press(screen.getByText("Spør om skiftet"))
        const setWishes = jest.fn()
        await succeed({ setWishes })
        expect(setWishes).toHaveBeenCalledWith([{ shift_id: 1, answer: "want" }])
        expect(onDone).toHaveBeenCalledWith("requested")
    })

    it("withdraws a request", async () => {
        mockPlace.value = place({ action: "request", requested: true })
        const onDone = jest.fn()
        render(<PlaceDetailScreen placeId={3} onDone={onDone} />)
        fireEvent.press(screen.getByText("Trekk forespørselen"))
        const setWishes = jest.fn()
        await succeed({ setWishes })
        expect(setWishes).toHaveBeenCalledWith([{ shift_id: 1, answer: "cannot" }])
        expect(onDone).toHaveBeenCalledWith("requestWithdrawn")
    })

    it("shows why a place cannot be had, without a button", () => {
        mockPlace.value = place({
            action: null,
            allowed: false,
            refusals: [{ code: "overlapping_shift", data: { shift_id: 9 } }],
        })
        render(<PlaceDetailScreen placeId={3} onDone={jest.fn()} />)
        expect(screen.getByText("Du har et annet skift samtidig.")).toBeTruthy()
        expect(screen.getByText("✕")).toBeTruthy()
        expect(screen.queryByText("Ta plassen")).toBeNull()
        expect(screen.queryByText("Spør om skiftet")).toBeNull()
    })

    it("says so when the place is no longer in any list", () => {
        mockPlace.value = null
        render(<PlaceDetailScreen placeId={3} onDone={jest.fn()} />)
        expect(screen.getByText("Fant ikke plassen. Gå tilbake og oppdater listen.")).toBeTruthy()
    })

    it("checks only a place the volunteer may take, not one in another bar to ask for", () => {
        mockPlace.value = place({ action: "request", group_id: 9, venue: "Grøndahls" })
        render(<PlaceDetailScreen placeId={3} onDone={jest.fn()} />)
        expect(mockCheckWanted).toHaveBeenLastCalledWith(false)
        expect(screen.getByText("Spør om skiftet")).toBeTruthy()
    })
})

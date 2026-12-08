jest.mock("@expo/vector-icons", () => ({ MaterialIcons: () => null }))
jest.mock("@/shared/theme/use-theme-runtime-colors", () => ({
    useThemeRuntimeColors: () => ({ textPrimary: "#111", textSecondary: "#666", surface: "#fff" }),
}))
const mockPerform = jest.fn().mockResolvedValue(true)
jest.mock("@/features/shifts/vm/useShiftActions", () => ({
    useShiftActions: () => ({ perform: mockPerform, isBusy: false, feedback: null }),
}))
const mockPlacements = { value: [] as unknown[] }
const mockQualifications = { value: [] as unknown[] }
jest.mock("@/features/shifts/vm/useShiftsQueries", () => ({
    usePlacements: () => ({
        isPending: false,
        isError: false,
        data: mockPlacements.value,
        refetch: jest.fn(),
    }),
    useQualifications: () => ({ isError: false, data: mockQualifications.value }),
    useShiftGroups: () => ({ data: [{ group_id: 7, name: "Stjernesalen" }] }),
}))

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native"
import { MyShiftsList } from "@/features/shifts/ui/components/MyShiftsList"

const placement = (overrides: Record<string, unknown> = {}) => ({
    placement_id: 10,
    place_kind: "skjenker",
    shift_id: 1,
    group_id: 7,
    title: "Kveldsskift",
    venue: "Stjernesalen",
    starts_at: "2999-01-15T19:00:00Z",
    ends_at: "2999-01-16T02:00:00Z",
    arrives_at: null,
    leaves_at: null,
    absent: false,
    ...overrides,
})

describe("MyShiftsList", () => {
    beforeEach(() => {
        mockPerform.mockClear()
        mockQualifications.value = []
    })

    it("shows upcoming shifts in Oslo time and hides past ones", () => {
        mockPlacements.value = [
            placement(),
            placement({
                placement_id: 11,
                title: "Gammelt skift",
                ends_at: "2000-01-01T00:00:00Z",
            }),
        ]
        render(<MyShiftsList />)
        expect(screen.getByText("Kveldsskift")).toBeTruthy()
        expect(screen.getByText("20:00–03:00")).toBeTruthy()
        expect(screen.getByText("Stjernesalen · Skjenker")).toBeTruthy()
        expect(screen.queryByText("Gammelt skift")).toBeNull()
    })

    it("shows the person's own times when a leader changed them", () => {
        mockPlacements.value = [placement({ arrives_at: "2999-01-15T20:00:00Z" })]
        render(<MyShiftsList />)
        expect(screen.getByText("Dine tider: 21:00–03:00")).toBeTruthy()
    })

    it("says whom a skiftleder trains, and who trains someone in training", () => {
        mockPlacements.value = [
            placement({
                training: {
                    role: "trainer",
                    people: [
                        { name: "Kari B", place_kind: "skjenker" },
                        { name: "Sara H", place_kind: "skjenker" },
                    ],
                },
            }),
        ]
        const view = render(<MyShiftsList />)
        expect(
            screen.getByText("Opplæring: du lærer opp Kari B (skjenker) og Sara H (skjenker)."),
        ).toBeTruthy()

        mockPlacements.value = [
            placement({
                training: {
                    role: "trainee",
                    people: [{ name: "Even M", place_kind: "skiftleder" }],
                },
            }),
        ]
        view.rerender(<MyShiftsList />)
        expect(screen.getByText("Opplæringsskift: Even M lærer deg opp.")).toBeTruthy()

        mockPlacements.value = [placement({ training: { role: "trainee", people: [] } })]
        view.rerender(<MyShiftsList />)
        expect(screen.getByText("Opplæringsskift.")).toBeTruthy()
    })

    it("reports absence with an optional message", async () => {
        mockPlacements.value = [placement()]
        render(<MyShiftsList />)
        fireEvent.press(screen.getByText("Kan ikke komme"))
        fireEvent.changeText(
            screen.getByPlaceholderText("Melding til lederne (valgfritt)"),
            " Syk ",
        )
        fireEvent.press(screen.getByText("Meld fravær"))

        await waitFor(() => expect(mockPerform).toHaveBeenCalledTimes(1))
        const action = mockPerform.mock.calls[0][0]
        expect(action.notice).toBe("absenceReported")
        const reportAbsence = jest.fn()
        await action.run({ reportAbsence })
        expect(reportAbsence).toHaveBeenCalledWith(10, "Syk")
    })

    it("reminds the person that the shift is still theirs, more strongly under a day before", () => {
        mockPlacements.value = [placement()]
        const view = render(<MyShiftsList />)
        fireEvent.press(screen.getByText("Kan ikke komme"))
        expect(screen.getByText(/har ansvaret for det til noen tar plassen din/)).toBeTruthy()
        expect(screen.queryByText(/under ett døgn/)).toBeNull()

        const soon = new Date(Date.now() + 3 * 60 * 60 * 1000)
        mockPlacements.value = [
            placement({
                starts_at: soon.toISOString(),
                ends_at: new Date(soon.getTime() + 6 * 60 * 60 * 1000).toISOString(),
            }),
        ]
        // Another day, so the card is new and the prompt closed.
        view.rerender(<MyShiftsList />)
        fireEvent.press(screen.getByText("Kan ikke komme"))
        expect(screen.getByText(/under ett døgn til skiftet/)).toBeTruthy()
    })

    it("lets the person undo a reported absence", async () => {
        mockPlacements.value = [placement({ absent: true })]
        render(<MyShiftsList />)
        expect(screen.getByText("Du har meldt fravær.")).toBeTruthy()
        fireEvent.press(screen.getByText("Angre fravær"))
        await waitFor(() => expect(mockPerform.mock.calls[0][0].notice).toBe("absenceWithdrawn"))
    })

    it("shows a notice handed over from another screen", () => {
        mockPlacements.value = []
        render(<MyShiftsList notice="taken" />)
        expect(screen.getByText("Du har tatt plassen.")).toBeTruthy()
        expect(screen.getByText("Du har ingen skift ennå.")).toBeTruthy()
    })

    it("counts a skjenker qualification in the parent group, as Personal does", () => {
        mockPlacements.value = []
        mockQualifications.value = [
            { group_id: 1, place_kind: "skjenker", status: "approved", takes_trainees: true },
            { group_id: 7, place_kind: "skiftleder", status: "approved", takes_trainees: true },
        ]
        render(<MyShiftsList />)
        expect(screen.getByText("Skjenker")).toBeTruthy()
        expect(screen.getByLabelText("Lærer opp nye skjenkere")).toBeTruthy()
        expect(screen.getByLabelText("Lærer opp nye skiftledere")).toBeTruthy()
    })

    it("gives approved skiftledere the trainee switches, and nobody else", () => {
        mockPlacements.value = []
        mockQualifications.value = [
            { group_id: 7, place_kind: "skiftleder", status: "approved", takes_trainees: true },
            { group_id: 7, place_kind: "skjenker", status: "approved", takes_trainees: false },
        ]
        const view = render(<MyShiftsList />)
        expect(screen.getByText("Lærer opp nye skiftledere")).toBeTruthy()
        fireEvent(screen.getByLabelText("Lærer opp nye skjenkere"), "valueChange", true)
        expect(mockPerform.mock.calls[0][0].notice).toBe("saved")

        mockQualifications.value = [
            { group_id: 7, place_kind: "skjenker", status: "approved", takes_trainees: true },
        ]
        view.rerender(<MyShiftsList />)
        expect(screen.getByText("Stjernesalen · Skjenker")).toBeTruthy()
        expect(screen.queryByText("Lærer opp nye skjenkere")).toBeNull()
    })
})

jest.mock("@/shared/theme/use-theme-runtime-colors", () => ({
    useThemeRuntimeColors: () => ({ textPrimary: "#111" }),
}))
const mockSave = jest.fn().mockResolvedValue(true)
const mockSaveState = { feedback: null as unknown }
jest.mock("@/features/shifts/vm/useSaveWishAnswers", () => ({
    useSaveWishAnswers: () => ({
        save: mockSave,
        isSaving: false,
        feedback: mockSaveState.feedback,
        clearFeedback: jest.fn(),
    }),
}))
const mockCalendar = { view: undefined as unknown, isPending: false, error: null as unknown }
const mockSelectMonth = jest.fn()
jest.mock("@/features/shifts/vm/useWishCalendar", () => ({
    useWishCalendar: () => ({
        view: mockCalendar.view,
        isPending: mockCalendar.isPending,
        error: mockCalendar.error,
        selectMonth: mockSelectMonth,
        refetch: jest.fn(),
    }),
}))

import { fireEvent, render, screen } from "@testing-library/react-native"
import { createShiftsApiError } from "@/features/shifts/domain/shiftsError"
import { WishCalendarPanel } from "@/features/shifts/ui/components/WishCalendarPanel"

const shift = (id: number, day: string, overrides: Record<string, unknown> = {}) => ({
    shift_id: id,
    group_id: 1,
    group_name: "Stjerne",
    day,
    starts_at: `${day}T${id % 2 ? "11:30" : "17:00"}:00+01:00`,
    ends_at: `${day}T20:00:00+01:00`,
    time_label: "11:30-17:00",
    title: id % 2 ? "Dagskift" : "Kveldsskift",
    answer: null,
    accepts_wishes: true,
    past: false,
    ...overrides,
})

const month = (shifts: unknown[], overrides: Record<string, unknown> = {}) => ({
    month: "2026-12",
    month_label: "Desember 2026",
    months: [
        { month: "2026-11", label: "November" },
        { month: "2026-12", label: "Desember" },
    ],
    groups: [],
    note: null,
    max_shifts: null,
    mine: [],
    shifts,
    ...overrides,
})

const day = (label: string) => screen.getByLabelText(new RegExp(`^${label}:`))

describe("WishCalendarPanel", () => {
    beforeEach(() => {
        jest.clearAllMocks()
        mockSaveState.feedback = null
        mockCalendar.isPending = false
        mockCalendar.error = null
        mockCalendar.view = month([
            shift(1, "2026-12-04", { answer: "vil" }),
            shift(2, "2026-12-04", { answer: "nei" }),
            shift(3, "2026-12-11"),
            shift(4, "2026-12-11"),
            shift(5, "2026-12-18", { accepts_wishes: false, answer: "kan" }),
        ])
    })

    it("shows the month, text equivalents of the dot colours and the not-set state", () => {
        render(<WishCalendarPanel />)
        expect(screen.getByText("Desember 2026")).toBeTruthy()
        expect(day("4. desember").props.accessibilityLabel).toBe(
            "4. desember: Dagskift vil, Kveldsskift kan ikke",
        )
        expect(day("11. desember").props.accessibilityLabel).toBe(
            "11. desember: Dagskift ikke satt, Kveldsskift ikke satt",
        )
        expect(day("18. desember").props.accessibilityLabel).toContain("uka er publisert")
        expect(screen.getByText("Ingen dager valgt")).toBeTruthy()
    })

    it("selects a day, counts it and saves the answer for its shifts only", () => {
        render(<WishCalendarPanel />)
        fireEvent.press(day("4. desember"))
        expect(day("4. desember").props.accessibilityState.selected).toBe(true)
        expect(screen.getByText("1 dag valgt")).toBeTruthy()

        fireEvent.press(screen.getByText("Kan hvis nødvendig"))
        expect(mockSave).toHaveBeenCalledTimes(1)
        const [shifts, answer] = mockSave.mock.calls[0]
        expect(shifts.map((item: { shift_id: number }) => item.shift_id)).toEqual([1, 2])
        expect(answer).toBe("kan")
    })

    it("sends null for 'Fjern svar'", () => {
        render(<WishCalendarPanel />)
        fireEvent.press(day("11. desember"))
        fireEvent.press(screen.getByText("Fjern svar"))
        expect(mockSave.mock.calls[0][1]).toBeNull()
    })

    it("does not save while no day is selected", () => {
        render(<WishCalendarPanel />)
        fireEvent.press(screen.getByText("Vil gjerne"))
        expect(mockSave).not.toHaveBeenCalled()
    })

    it("selects every selectable day of a weekday with its letter, not the published one", () => {
        render(<WishCalendarPanel />)
        fireEvent.press(screen.getByLabelText("Velg alle fredager"))
        expect(screen.getByText("2 dager valgt")).toBeTruthy()
        expect(day("18. desember").props.accessibilityState.selected).toBe(false)
    })

    it("explains a published day and does not select it", () => {
        render(<WishCalendarPanel />)
        fireEvent.press(day("18. desember"))
        expect(screen.getByText("Uka er publisert")).toBeTruthy()
        expect(day("18. desember").props.accessibilityState.selected).toBe(false)
    })

    it("says nothing for a past day", () => {
        mockCalendar.view = month([shift(1, "2026-12-02", { past: true, accepts_wishes: false })])
        render(<WishCalendarPanel />)
        fireEvent.press(day("2. desember"))
        expect(screen.queryByText("Uka er publisert")).toBeNull()
    })

    it("limits the answer to one shift title with 'Svaret gjelder'", () => {
        render(<WishCalendarPanel />)
        expect(screen.getByText("Alle skift")).toBeTruthy()
        fireEvent.press(screen.getByText("Kveldsskift"))
        fireEvent.press(day("11. desember"))
        fireEvent.press(screen.getByText("Kan ikke"))
        expect(
            mockSave.mock.calls[0][0].map((item: { shift_id: number }) => item.shift_id),
        ).toEqual([4])
    })

    it("hides 'Svaret gjelder' when the month has one shift title", () => {
        mockCalendar.view = month([shift(1, "2026-12-04"), shift(3, "2026-12-11")])
        render(<WishCalendarPanel />)
        expect(screen.queryByText("Svaret gjelder")).toBeNull()
    })

    it("switches month among the months the server offers", () => {
        render(<WishCalendarPanel />)
        fireEvent.press(screen.getByText("November"))
        expect(mockSelectMonth).toHaveBeenCalledWith("2026-11")
    })

    it("shows the server's refusal text", () => {
        mockSaveState.feedback = {
            kind: "error",
            error: createShiftsApiError({
                kind: "conflict",
                message: "Uka er publisert. (1 av 2 skift kunne ikke endres. Ingenting er lagret.)",
                status: 409,
            }),
        }
        render(<WishCalendarPanel />)
        expect(screen.getByText(/Ingenting er lagret/)).toBeTruthy()
    })

    it("shows loading and error states", () => {
        mockCalendar.view = undefined
        mockCalendar.isPending = true
        const { unmount } = render(<WishCalendarPanel />)
        expect(screen.queryByText("Desember 2026")).toBeNull()
        unmount()
        mockCalendar.isPending = false
        mockCalendar.error = createShiftsApiError({ kind: "network", message: "x" })
        render(<WishCalendarPanel />)
        expect(screen.getByText("Prøv igjen")).toBeTruthy()
    })

    it("does not render deadline, note or maks yet", () => {
        mockCalendar.view = month([shift(1, "2026-12-04")], {
            note: "Hei",
            max_shifts: 3,
            groups: [
                {
                    group_id: 1,
                    group_name: "Stjerne",
                    has_answered: false,
                    deadline: "2026-11-15",
                    days_left: 3,
                },
            ],
        })
        render(<WishCalendarPanel />)
        expect(screen.queryByText("Hei")).toBeNull()
        expect(screen.queryByText(/Svarfrist|15\. november/)).toBeNull()
    })
})

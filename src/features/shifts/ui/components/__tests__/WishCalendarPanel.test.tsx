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

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native"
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

const grondahls = { group_id: 2, group_name: "Grøndahls" }

const optionLabels = (): string[] =>
    within(screen.getByTestId("wish-scope-row"))
        .getAllByText(/./)
        .map(node => String(node.props.children))

// Which dots (0 = leftmost) of a day carry the dark ring.
const ringedPositions = (label: string): number[] =>
    within(day(label))
        .getAllByTestId(/^wish-dot/, { includeHiddenElements: true })
        .flatMap((dot, index) => (dot.props.testID === "wish-dot-ringed" ? [index] : []))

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
        expect(screen.queryByTestId("wish-action-bar")).toBeNull()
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

    it("has no action bar without a selection, and shows it with one", () => {
        render(<WishCalendarPanel />)
        expect(screen.queryByTestId("wish-action-bar")).toBeNull()
        expect(screen.queryByText("Vil gjerne")).toBeNull()
        fireEvent.press(day("4. desember"))
        const bar = screen.getByTestId("wish-action-bar")
        expect(within(bar).getByText("1 dag valgt")).toBeTruthy()
        for (const label of ["Vil gjerne", "Kan hvis nødvendig", "Kan ikke", "Fjern svar"]) {
            expect(within(bar).getByText(label)).toBeTruthy()
        }
        fireEvent.press(day("4. desember"))
        expect(screen.queryByTestId("wish-action-bar")).toBeNull()
    })

    it("hides the bar again after an answer is saved", async () => {
        render(<WishCalendarPanel />)
        fireEvent.press(day("4. desember"))
        fireEvent.press(screen.getByText("Vil gjerne"))
        await waitFor(() => expect(screen.queryByTestId("wish-action-bar")).toBeNull())
        expect(day("4. desember").props.accessibilityState.selected).toBe(false)
    })

    it("keeps the bar and the selection when the save is refused", async () => {
        mockSave.mockResolvedValueOnce(false)
        render(<WishCalendarPanel />)
        fireEvent.press(day("4. desember"))
        fireEvent.press(screen.getByText("Vil gjerne"))
        await waitFor(() => expect(mockSave).toHaveBeenCalled())
        expect(screen.getByTestId("wish-action-bar")).toBeTruthy()
    })

    it("keeps 'Forklaring' collapsed until pressed, then shows the hint and the legend", () => {
        render(<WishCalendarPanel />)
        expect(screen.getByText("Forklaring")).toBeTruthy()
        expect(screen.queryByText(/Hver prikk er ett skift/)).toBeNull()
        expect(screen.queryByText("dine skift")).toBeNull()
        fireEvent.press(screen.getByText("Forklaring"))
        expect(screen.getByText(/Hver prikk er ett skift/)).toBeTruthy()
        for (const label of ["vil", "kan", "kan ikke", "ikke satt", "dine skift"]) {
            expect(screen.getByText(label)).toBeTruthy()
        }
        fireEvent.press(screen.getByText("Forklaring"))
        expect(screen.queryByText(/Hver prikk er ett skift/)).toBeNull()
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

    it("limits the answer to the second shift of the day with 'Svaret gjelder'", () => {
        render(<WishCalendarPanel />)
        expect(optionLabels()).toEqual(["Alle skift", "1. skift", "2. skift"])
        fireEvent.press(screen.getByText("2. skift"))
        fireEvent.press(day("11. desember"))
        expect(ringedPositions("11. desember")).toEqual([1])
        fireEvent.press(screen.getByText("Kan ikke"))
        expect(
            mockSave.mock.calls[0][0].map((item: { shift_id: number }) => item.shift_id),
        ).toEqual([4])
    })

    it("rings every dot of a selected day with 'Alle skift'", () => {
        render(<WishCalendarPanel />)
        fireEvent.press(day("4. desember"))
        expect(ringedPositions("4. desember")).toEqual([0, 1])
    })

    describe("with two bars", () => {
        // Dec 4: Stjerne 1, Grøndahls, Stjerne 2 (dot order by start time). Dec 5: only
        // Grøndahls. Dec 6: only Stjerne.
        beforeEach(() => {
            mockCalendar.view = month([
                shift(1, "2026-12-04"),
                shift(2, "2026-12-04"),
                shift(3, "2026-12-04", grondahls),
                shift(4, "2026-12-05", grondahls),
                shift(5, "2026-12-06"),
            ])
        })

        it("offers one option per place for the bar with two shifts and one for the other", () => {
            render(<WishCalendarPanel />)
            expect(optionLabels()).toEqual([
                "Alle skift",
                "Stjerne 1. skift",
                "Stjerne 2. skift",
                "Grøndahls",
            ])
        })

        it.each([
            ["Alle skift", [0, 1, 2], [0], [0], [1, 2, 3, 4, 5]],
            ["Stjerne 1. skift", [0], [], [0], [1, 5]],
            ["Stjerne 2. skift", [2], [], [], [2]],
            ["Grøndahls", [1], [0], [], [3, 4]],
        ])("%s rings and sends only its own shifts", (option, d4, d5, d6, ids) => {
            render(<WishCalendarPanel />)
            fireEvent.press(day("4. desember"))
            fireEvent.press(day("5. desember"))
            fireEvent.press(day("6. desember"))
            fireEvent.press(screen.getByText(option as string))
            expect(ringedPositions("4. desember")).toEqual(d4)
            expect(ringedPositions("5. desember")).toEqual(d5)
            expect(ringedPositions("6. desember")).toEqual(d6)
            fireEvent.press(screen.getByText("Vil gjerne"))
            const sent = mockSave.mock.calls[0][0].map(
                (item: { shift_id: number }) => item.shift_id,
            )
            expect([...sent].sort()).toEqual(ids)
        })
    })

    it("hides 'Svaret gjelder' when the only bar has one shift a day", () => {
        mockCalendar.view = month([
            shift(1, "2026-12-04"),
            shift(2, "2026-12-11"),
            shift(3, "2026-12-18"),
        ])
        render(<WishCalendarPanel />)
        expect(screen.queryByText("Svaret gjelder")).toBeNull()
        expect(screen.queryByText("Alle skift")).toBeNull()
    })

    it("keeps the options on one scrolling line", () => {
        render(<WishCalendarPanel />)
        expect(screen.getByTestId("wish-scope-row").props.horizontal).toBe(true)
    })

    it("steps through the months and stops at both ends", () => {
        mockCalendar.view = month([shift(1, "2026-12-04")], {
            months: [
                { month: "2026-09", label: "September" },
                { month: "2026-10", label: "Oktober" },
                { month: "2026-11", label: "November" },
                { month: "2026-12", label: "Desember" },
            ],
        })
        render(<WishCalendarPanel />)
        fireEvent.press(screen.getByLabelText("Neste måned"))
        expect(mockSelectMonth).not.toHaveBeenCalled()
        expect(screen.getByLabelText("Neste måned").props.accessibilityState.disabled).toBe(true)
        fireEvent.press(screen.getByLabelText("Forrige måned"))
        expect(mockSelectMonth).toHaveBeenCalledWith("2026-11")
    })

    it("does not step before the first month", () => {
        mockCalendar.view = month([shift(1, "2026-11-04")], {
            month: "2026-11",
            month_label: "November 2026",
        })
        render(<WishCalendarPanel />)
        expect(screen.getByLabelText("Forrige måned").props.accessibilityState.disabled).toBe(true)
        fireEvent.press(screen.getByLabelText("Forrige måned"))
        expect(mockSelectMonth).not.toHaveBeenCalled()
        fireEvent.press(screen.getByLabelText("Neste måned"))
        expect(mockSelectMonth).toHaveBeenCalledWith("2026-12")
    })

    it("shows the month name between the buttons", () => {
        render(<WishCalendarPanel />)
        expect(screen.getByText("Desember 2026")).toBeTruthy()
    })

    it("shows an earlier month dimmed, not selectable, with the answers and the read-only line", () => {
        mockCalendar.view = month(
            [shift(1, "2026-11-04", { past: true, accepts_wishes: false, answer: "vil" })],
            { month: "2026-11", month_label: "November 2026", mine: [{ day: "2026-11-04" }] },
        )
        render(<WishCalendarPanel />)
        expect(screen.getByText("Denne måneden kan ikke endres")).toBeTruthy()
        expect(day("4. november").props.accessibilityLabel).toContain("vil")
        expect(day("4. november").props.accessibilityLabel).toContain("du har skift")
        fireEvent.press(day("4. november"))
        expect(screen.queryByTestId("wish-action-bar")).toBeNull()
    })

    it("does not show the read-only line when a day can be changed", () => {
        render(<WishCalendarPanel />)
        expect(screen.queryByText("Denne måneden kan ikke endres")).toBeNull()
    })

    it.each([
        ["four rows", "2027-02"],
        ["five rows", "2026-12"],
        ["six rows", "2026-11"],
    ])("renders six week rows for a month with %s", (_name, key) => {
        mockCalendar.view = month([], { month: key, month_label: key })
        render(<WishCalendarPanel />)
        expect(screen.getAllByTestId("wish-week-row")).toHaveLength(6)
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
        fireEvent.press(day("4. desember"))
        expect(
            within(screen.getByTestId("wish-action-bar")).getByText(/Ingenting er lagret/),
        ).toBeTruthy()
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

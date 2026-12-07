import {
    affectedShiftIds,
    affectedShifts,
    buildAnswerBatch,
    buildMonthGrid,
    buildScopeOptions,
    buildWishCalendarView,
    describeDay,
    findScope,
    formatMonthName,
    formatWeekday,
    gridDays,
    hasScopeChoice,
    hasSelectableDay,
    neighbourMonths,
    pruneSelection,
    resolveDefaultMonth,
    shiftPositions,
    toggleDay,
    toggleWeekday,
    type WishCalendarShift,
    type WishCalendarView,
    type WishDay,
    wishMonths,
} from "@/features/shifts/domain/wishCalendar"

const shift = (id: number, day: string, overrides: Partial<WishCalendarShift> = {}) => ({
    shift_id: id,
    group_id: 1,
    group_name: "Stjerne",
    day,
    starts_at: `${day}T11:30:00+01:00`,
    title: "Dagskift",
    answer: null,
    accepts_wishes: true,
    past: false,
    ...overrides,
})

const view = (
    shifts: WishCalendarShift[],
    overrides: Partial<WishCalendarView> = {},
): WishCalendarView => ({
    month: "2026-12",
    months: [{ month: "2026-12" }],
    shifts,
    mine: [],
    ...overrides,
})

const dayOf = (v: WishCalendarView, date: string): WishDay => {
    const found = gridDays(buildMonthGrid(v)).find(day => day.date === date)
    if (!found) throw new Error(`no day ${date}`)
    return found
}

describe("buildMonthGrid", () => {
    it("pads the first week so December 2026 (a Tuesday) starts in the second column", () => {
        const grid = buildMonthGrid(view([]))
        expect(grid[0]).toBeNull()
        expect(grid[1]?.date).toBe("2026-12-01")
        expect(gridDays(grid)).toHaveLength(31)
        expect(dayOf(view([]), "2026-12-01").weekdayIndex).toBe(1)
        expect(dayOf(view([]), "2026-12-06").weekdayIndex).toBe(6)
    })

    it("places dots by the server's day and orders them by starts_at", () => {
        const v = view([
            shift(2, "2026-12-04", {
                title: "Kveldsskift",
                starts_at: "2026-12-04T17:00:00+01:00",
            }),
            shift(1, "2026-12-04"),
            // Ends after midnight: still on its start day.
            shift(3, "2026-12-05", { starts_at: "2026-12-05T22:00:00+01:00" }),
        ])
        expect(dayOf(v, "2026-12-04").dots.map(dot => dot.shiftId)).toEqual([1, 2])
        expect(dayOf(v, "2026-12-05").dots.map(dot => dot.shiftId)).toEqual([3])
        expect(dayOf(v, "2026-12-06").dots).toEqual([])
    })

    it("ignores the device time zone: an Oslo date near midnight UTC stays on its day", () => {
        const v = view([shift(1, "2026-12-04", { starts_at: "2026-12-03T23:30:00Z" })])
        expect(dayOf(v, "2026-12-04").dots).toHaveLength(1)
        expect(dayOf(v, "2026-12-03").dots).toHaveLength(0)
    })

    it("marks days with an open shift selectable and days without shifts as neither", () => {
        const v = view([shift(1, "2026-12-04")])
        expect(dayOf(v, "2026-12-04")).toMatchObject({ selectable: true, blockedReason: null })
        expect(dayOf(v, "2026-12-03")).toMatchObject({ selectable: false, blockedReason: null })
    })

    it("dims published and past shifts and gives the reason", () => {
        const v = view([
            shift(1, "2026-12-04", { accepts_wishes: false, answer: "want" }),
            shift(2, "2026-12-02", { past: true, accepts_wishes: false, answer: "cannot" }),
            shift(3, "2026-12-07"),
            shift(4, "2026-12-07", { accepts_wishes: false }),
        ])
        const published = dayOf(v, "2026-12-04")
        expect(published).toMatchObject({ selectable: false, blockedReason: "published" })
        expect(published.dots[0]).toMatchObject({ answer: "want", dimmed: true })
        expect(dayOf(v, "2026-12-02")).toMatchObject({ selectable: false, blockedReason: "past" })
        // A day with one open shift stays selectable; only its published dot is dimmed.
        const mixed = dayOf(v, "2026-12-07")
        expect(mixed.selectable).toBe(true)
        expect(mixed.dots.map(dot => dot.dimmed)).toEqual([false, true])
    })

    it("marks own shifts by day, separate from the dots", () => {
        const v = view([shift(1, "2026-12-04")], {
            mine: [{ day: "2026-12-10" }],
        })
        expect(dayOf(v, "2026-12-10")).toMatchObject({ hasOwnShift: true, dots: [] })
        expect(dayOf(v, "2026-12-04").hasOwnShift).toBe(false)
    })
})

describe("selection", () => {
    // Fri 4 Dec and Fri 11 Dec open, Fri 18 Dec published, Fri 25 Dec none; Wed 2 Dec past.
    const v = view([
        shift(1, "2026-12-04"),
        shift(2, "2026-12-11"),
        shift(3, "2026-12-18", { accepts_wishes: false }),
        shift(4, "2026-12-02", { past: true, accepts_wishes: false }),
    ])
    const grid = buildMonthGrid(v)

    it("toggles a selectable day on and off", () => {
        const on = toggleDay(new Set(), dayOf(v, "2026-12-04"))
        expect([...on]).toEqual(["2026-12-04"])
        expect([...toggleDay(on, dayOf(v, "2026-12-04"))]).toEqual([])
    })

    it("does not select dimmed days or days without shifts", () => {
        const empty = new Set<string>()
        expect(toggleDay(empty, dayOf(v, "2026-12-18"))).toBe(empty)
        expect(toggleDay(empty, dayOf(v, "2026-12-02"))).toBe(empty)
        expect(toggleDay(empty, dayOf(v, "2026-12-25"))).toBe(empty)
    })

    it("a weekday letter selects only the selectable days of that weekday", () => {
        const friday = 4
        expect([...toggleWeekday(grid, new Set(), friday)].sort()).toEqual([
            "2026-12-04",
            "2026-12-11",
        ])
    })

    it("a weekday letter clears when all its days are selected, and adds the rest otherwise", () => {
        const friday = 4
        const all = toggleWeekday(grid, new Set(), friday)
        expect([...toggleWeekday(grid, all, friday)]).toEqual([])
        const some = new Set(["2026-12-04"])
        expect([...toggleWeekday(grid, some, friday)].sort()).toEqual(["2026-12-04", "2026-12-11"])
    })

    it("a weekday without selectable days changes nothing", () => {
        const empty = new Set<string>()
        expect(toggleWeekday(grid, empty, 6)).toBe(empty)
    })

    it("drops days that are no longer selectable", () => {
        const kept = new Set(["2026-12-04"])
        expect(pruneSelection(grid, kept)).toBe(kept)
        expect([...pruneSelection(grid, new Set(["2026-12-04", "2026-12-18"]))]).toEqual([
            "2026-12-04",
        ])
    })
})

const words = {
    position: (n: number) => `${n}. skift`,
    barPosition: (bar: string, n: number) => `${bar} ${n}. skift`,
}
const grondahls = { group_id: 2, group_name: "Grøndahls" }

describe("buildScopeOptions", () => {
    it("one bar: one option per place in the day, by position and not by title", () => {
        const options = buildScopeOptions(
            [
                shift(1, "2026-12-04", { title: "Dagskift" }),
                shift(2, "2026-12-04", {
                    title: "Dagskift",
                    starts_at: "2026-12-04T17:00:00+01:00",
                }),
                shift(3, "2026-12-05", { title: "Noe annet" }),
            ],
            words,
        )
        expect(options.map(option => option.label)).toEqual(["1. skift", "2. skift"])
        expect(hasScopeChoice(options)).toBe(true)
    })

    it("one bar with one shift a day gives no choice", () => {
        const options = buildScopeOptions(
            [shift(1, "2026-12-04"), shift(2, "2026-12-05", { title: "Kveldsskift" })],
            words,
        )
        expect(options).toEqual([])
        expect(hasScopeChoice(options)).toBe(false)
    })

    it("several bars: places for a bar with more shifts a day, the bar name for one without", () => {
        const options = buildScopeOptions(
            [
                shift(1, "2026-12-04"),
                shift(2, "2026-12-04", { starts_at: "2026-12-04T17:00:00+01:00" }),
                shift(3, "2026-12-04", grondahls),
                shift(4, "2026-12-05", { ...grondahls, title: "Kveld" }),
            ],
            words,
        )
        expect(options.map(option => option.label)).toEqual([
            "Stjerne 1. skift",
            "Stjerne 2. skift",
            "Grøndahls",
        ])
    })

    it("orders the bars by first appearance", () => {
        const options = buildScopeOptions(
            [shift(1, "2026-12-04", grondahls), shift(2, "2026-12-04")],
            words,
        )
        expect(options.map(option => option.label)).toEqual(["Grøndahls", "Stjerne"])
    })

    it("two bars with one shift a day each still give a choice", () => {
        const options = buildScopeOptions(
            [shift(1, "2026-12-04"), shift(2, "2026-12-04", grondahls)],
            words,
        )
        expect(hasScopeChoice(options)).toBe(true)
    })

    it("falls back to all shifts for an unknown key", () => {
        expect(findScope([], "gone")).toBeNull()
    })
})

describe("shiftPositions and dots", () => {
    it("numbers shifts per bar per day by starts_at, whatever the server order", () => {
        const shifts = [
            shift(5, "2026-12-04", { starts_at: "2026-12-04T17:00:00+01:00" }),
            shift(6, "2026-12-04", grondahls),
            shift(7, "2026-12-04"),
            shift(8, "2026-12-05"),
        ]
        expect(Object.fromEntries(shiftPositions(shifts))).toEqual({ 5: 2, 6: 1, 7: 1, 8: 1 })
        const dots = dayOf(view(shifts), "2026-12-04").dots
        expect(dots.map(dot => [dot.shiftId, dot.groupId, dot.position])).toEqual([
            [6, 2, 1],
            [7, 1, 1],
            [5, 1, 2],
        ])
    })
})

describe("what an answer changes", () => {
    const shifts = [
        shift(1, "2026-12-04"),
        shift(2, "2026-12-04", { title: "Kveldsskift", starts_at: "2026-12-04T17:00:00+01:00" }),
        shift(3, "2026-12-05"),
        shift(4, "2026-12-11", { accepts_wishes: false }),
        shift(5, "2026-12-11", { past: true }),
    ]
    const v = view(shifts)

    it("covers all shifts of the selected days with 'Alle skift'", () => {
        const selected = new Set(["2026-12-04", "2026-12-11"])
        expect([...affectedShiftIds(v, selected, null)].sort()).toEqual([1, 2])
    })

    it("narrows to the chosen place in the day", () => {
        const second = findScope(buildScopeOptions(shifts, words), "1:2")
        expect([...affectedShiftIds(v, new Set(["2026-12-04", "2026-12-05"]), second)]).toEqual([2])
    })

    it("narrows to one bar, also on a day where only that bar has a shift", () => {
        const mixed = [
            shift(1, "2026-12-04"),
            shift(2, "2026-12-04", { starts_at: "2026-12-04T17:00:00+01:00" }),
            shift(3, "2026-12-04", grondahls),
            shift(4, "2026-12-05", grondahls),
            shift(5, "2026-12-06"),
        ]
        const days = new Set(["2026-12-04", "2026-12-05", "2026-12-06"])
        const options = buildScopeOptions(mixed, words)
        const ids = (key: string) => [
            ...affectedShiftIds(view(mixed), days, findScope(options, key)),
        ]
        expect(ids("1:1")).toEqual([1, 5])
        expect(ids("1:2")).toEqual([2])
        expect(ids("2:bar")).toEqual([3, 4])
    })

    it("skips shifts that do not accept wishes even when the place matches", () => {
        const closed = [shift(1, "2026-12-04"), shift(2, "2026-12-04", { accepts_wishes: false })]
        const second = findScope(buildScopeOptions(closed, words), "1:2")
        expect([...affectedShiftIds(view(closed), new Set(["2026-12-04"]), second)]).toEqual([])
    })

    it("builds the batch with explicit shift ids", () => {
        const picked = affectedShifts(v, new Set(["2026-12-04"]), null)
        expect(buildAnswerBatch(picked, "can")).toEqual({
            answers: [
                { shift_id: 1, answer: "can" },
                { shift_id: 2, answer: "can" },
            ],
        })
    })

    it("sends nothing when no shift is affected", () => {
        expect(buildAnswerBatch(affectedShifts(v, new Set(), null), "want")).toBeNull()
    })
})

describe("resolveDefaultMonth", () => {
    const months = [
        { month: "2026-09" },
        { month: "2026-10" },
        { month: "2026-11" },
        { month: "2026-12" },
        { month: "2027-01" },
    ]
    const closed = (month: string) =>
        view([shift(1, `${month}-04`, { accepts_wishes: false })], { month, months })
    const open = (month: string) => view([shift(2, `${month}-04`)], { month, months })

    it("keeps the current month when it has a shift that accepts wishes", () => {
        expect(resolveDefaultMonth(open("2026-11"), {})).toEqual({ kind: "done", month: "2026-11" })
    })

    it("asks for the next listed month while the current one has none", () => {
        const current = closed("2026-11")
        expect(resolveDefaultMonth(current, {})).toEqual({ kind: "probe", month: "2026-12" })
        expect(resolveDefaultMonth(current, { "2026-12": closed("2026-12") })).toEqual({
            kind: "probe",
            month: "2027-01",
        })
    })

    it("takes the first month after it that has one", () => {
        const fetched = { "2026-12": closed("2026-12"), "2027-01": open("2027-01") }
        expect(resolveDefaultMonth(closed("2026-11"), fetched)).toEqual({
            kind: "done",
            month: "2027-01",
        })
    })

    it("falls back to the current month when none has one", () => {
        const fetched = { "2026-12": closed("2026-12"), "2027-01": closed("2027-01") }
        expect(resolveDefaultMonth(closed("2026-11"), fetched)).toEqual({
            kind: "done",
            month: "2026-11",
        })
    })

    it("never fetches an earlier month to decide the default", () => {
        // Runs the same loop as useWishCalendar and records every month it would fetch.
        const requested: string[] = []
        const fetched: Record<string, WishCalendarView> = {}
        const current = closed("2026-11")
        let step = resolveDefaultMonth(current, fetched)
        while (step.kind === "probe") {
            requested.push(step.month)
            fetched[step.month] = step.month === "2027-01" ? open(step.month) : closed(step.month)
            step = resolveDefaultMonth(current, fetched)
        }
        expect(requested).toEqual(["2026-12", "2027-01"])
        expect(step).toEqual({ kind: "done", month: "2027-01" })
    })

    it("fetches nothing when the current month is the last one and has nothing open", () => {
        expect(resolveDefaultMonth(closed("2027-01"), {})).toEqual({
            kind: "done",
            month: "2027-01",
        })
    })

    it("keeps the current month when it is not in the list", () => {
        const current = view([shift(1, "2026-08-04", { accepts_wishes: false })], {
            month: "2026-08",
            months,
        })
        expect(resolveDefaultMonth(current, {})).toEqual({ kind: "done", month: "2026-08" })
    })

    it("treats past shifts as not open", () => {
        const current = view([shift(1, "2026-11-04", { past: true })], { month: "2026-11", months })
        expect(resolveDefaultMonth(current, {})).toEqual({ kind: "probe", month: "2026-12" })
    })
})

describe("describeDay", () => {
    const words = {
        monthName: "desember",
        answers: { want: "vil", can: "kan", cannot: "kan ikke", none: "ikke satt" },
        noShifts: "ingen skift",
        published: "uka er publisert",
        past: "forbi",
        ownShift: "du har skift",
    }

    it("spells out each dot's colour as text", () => {
        const v = view([
            shift(1, "2026-12-04", { answer: "want" }),
            shift(2, "2026-12-04", {
                title: "Kveldsskift",
                answer: "cannot",
                starts_at: "2026-12-04T17:00:00+01:00",
            }),
            shift(3, "2026-12-05"),
        ])
        expect(describeDay(dayOf(v, "2026-12-04"), words)).toBe(
            "4. desember: Dagskift vil, Kveldsskift kan ikke",
        )
        expect(describeDay(dayOf(v, "2026-12-05"), words)).toBe("5. desember: Dagskift ikke satt")
    })

    it("says so for empty, published, past and own days", () => {
        const v = view(
            [
                shift(1, "2026-12-04", { accepts_wishes: false, answer: "can" }),
                shift(2, "2026-12-02", { past: true, accepts_wishes: false }),
            ],
            { mine: [{ day: "2026-12-04" }] },
        )
        expect(describeDay(dayOf(v, "2026-12-03"), words)).toBe("3. desember: ingen skift")
        expect(describeDay(dayOf(v, "2026-12-04"), words)).toBe(
            "4. desember: Dagskift kan, uka er publisert, du har skift",
        )
        expect(describeDay(dayOf(v, "2026-12-02"), words)).toBe(
            "2. desember: Dagskift ikke satt, forbi",
        )
    })
})

describe("formatMonthName", () => {
    it("names the month in the app language", () => {
        expect(formatMonthName("2026-12", "nb-NO")).toBe("desember")
        expect(formatMonthName("2026-12", "en-GB")).toBe("December")
    })
})

describe("formatWeekday", () => {
    it("starts on Monday", () => {
        expect([0, 1, 2, 3, 4, 5, 6].map(i => formatWeekday(i, "nb-NO", "narrow")).join("")).toBe(
            "MTOTFLS",
        )
        expect(formatWeekday(0, "nb-NO", "long")).toBe("mandag")
        expect(formatWeekday(6, "en-GB", "long")).toBe("Sunday")
    })
})

describe("neighbourMonths and hasSelectableDay", () => {
    const months = [{ month: "2026-09" }, { month: "2026-10" }, { month: "2026-11" }]
    it("gives null at both ends", () => {
        expect(neighbourMonths(months, "2026-09")).toEqual({ previous: null, next: "2026-10" })
        expect(neighbourMonths(months, "2026-10")).toEqual({
            previous: "2026-09",
            next: "2026-11",
        })
        expect(neighbourMonths(months, "2026-11")).toEqual({ previous: "2026-10", next: null })
        expect(neighbourMonths(months, "2020-01")).toEqual({ previous: null, next: null })
    })

    it("reports a month where every shift is past as having no selectable day", () => {
        const past = view([shift(1, "2026-12-04", { past: true, accepts_wishes: false })])
        expect(hasSelectableDay(buildMonthGrid(past))).toBe(false)
        expect(hasSelectableDay(buildMonthGrid(view([shift(1, "2026-12-04")])))).toBe(true)
    })
})

describe("buildWishCalendarView", () => {
    it("turns Personal's wish list into a month view in Oslo days", () => {
        const view = buildWishCalendarView({
            month: "2027-01",
            today: "2027-01-10",
            now: new Date("2027-01-10T12:00:00Z"),
            groups: [{ group_id: 7, name: "Stjernesalen" }],
            wishes: [
                {
                    shift_id: 1,
                    group_id: 7,
                    title: "Kveldsskift",
                    // 23:30 UTC is already the next day in Oslo.
                    starts_at: "2027-01-14T23:30:00Z",
                    ends_at: "2027-01-15T03:00:00Z",
                    answer: "want",
                },
                {
                    shift_id: 2,
                    group_id: 7,
                    title: "Dagskift",
                    starts_at: "2027-01-09T10:30:00Z",
                    ends_at: "2027-01-09T16:00:00Z",
                    answer: null,
                },
            ],
            placements: [
                {
                    placement_id: 5,
                    place_kind: "skjenker",
                    shift_id: 3,
                    group_id: 7,
                    title: "Dagskift",
                    venue: "Stjernesalen",
                    starts_at: "2027-01-20T10:30:00Z",
                    ends_at: "2027-01-20T16:00:00Z",
                    arrives_at: null,
                    leaves_at: null,
                    absent: false,
                },
            ],
        })

        expect(view.shifts[0]).toMatchObject({
            day: "2027-01-15",
            group_name: "Stjernesalen",
            answer: "want",
            accepts_wishes: true,
            past: false,
        })
        expect(view.shifts[1]).toMatchObject({ past: true, accepts_wishes: false })
        expect(view.mine).toEqual([{ day: "2027-01-20" }])
        expect(view.months.map(option => option.month)).toEqual([
            "2027-01",
            "2027-02",
            "2027-03",
            "2027-04",
        ])
    })

    it("lists this month and the next three", () => {
        expect(wishMonths("2026-11-30").map(option => option.month)).toEqual([
            "2026-11",
            "2026-12",
            "2027-01",
            "2027-02",
        ])
    })
})

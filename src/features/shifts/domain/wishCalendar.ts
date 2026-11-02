import type {
    ShiftWishCalendarResponse,
    WishAnswersRequest,
    WishCalendarShift,
} from "@/core/api/kvarteret-personal"

// Pure logic for the wish calendar. Every date here is a "YYYY-MM-DD" string taken from the
// server (its `day` field is the Oslo date); no device time zone is ever used for a day.

export type WishCalendarView = ShiftWishCalendarResponse
export type WishAnswer = NonNullable<WishCalendarShift["answer"]>

export const ALL_SCOPE = "all"

// ---------------------------------------------------------------- grid

export interface WishDot {
    shiftId: number
    title: string
    groupName: string
    answer: WishAnswer | null
    // Published week or past shift: shown with the stored answer, not selectable.
    dimmed: boolean
}

export type BlockedReason = "published" | "past"

export interface WishDay {
    date: string
    dayNumber: number
    // 0 = Monday ... 6 = Sunday.
    weekdayIndex: number
    // Left to right by starts_at.
    dots: WishDot[]
    selectable: boolean
    blockedReason: BlockedReason | null
    hasOwnShift: boolean
}

// A null cell pads the first week so the grid starts on a Monday.
export type GridCell = WishDay | null

const parseMonth = (month: string): { year: number; monthIndex: number } => ({
    year: Number(month.slice(0, 4)),
    monthIndex: Number(month.slice(5, 7)) - 1,
})

const byStart = (a: WishCalendarShift, b: WishCalendarShift): number =>
    Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.shift_id - b.shift_id

export const isSelectableShift = (shift: WishCalendarShift): boolean =>
    shift.accepts_wishes && !shift.past

export const buildMonthGrid = (view: WishCalendarView): GridCell[] => {
    const { year, monthIndex } = parseMonth(view.month)
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
    const firstWeekday = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7
    const cells: GridCell[] = Array.from({ length: firstWeekday }, () => null)
    const ownDays = new Set(view.mine.map(own => own.day))

    for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
        const date = `${view.month}-${String(dayNumber).padStart(2, "0")}`
        const shifts = view.shifts.filter(shift => shift.day === date).sort(byStart)
        const selectable = shifts.some(isSelectableShift)
        const hasUpcoming = shifts.some(shift => !shift.past)
        cells.push({
            date,
            dayNumber,
            weekdayIndex: (firstWeekday + dayNumber - 1) % 7,
            dots: shifts.map(shift => ({
                shiftId: shift.shift_id,
                title: shift.title,
                groupName: shift.group_name,
                answer: shift.answer,
                dimmed: !isSelectableShift(shift),
            })),
            selectable,
            blockedReason:
                shifts.length === 0 || selectable ? null : hasUpcoming ? "published" : "past",
            hasOwnShift: ownDays.has(date),
        })
    }
    return cells
}

export const gridDays = (grid: readonly GridCell[]): WishDay[] =>
    grid.filter((cell): cell is WishDay => cell !== null)

// ---------------------------------------------------------------- selection

export const toggleDay = (selected: ReadonlySet<string>, day: WishDay): ReadonlySet<string> => {
    if (!day.selectable) return selected
    const next = new Set(selected)
    if (!next.delete(day.date)) next.add(day.date)
    return next
}

// A weekday letter selects every selectable day of that weekday in the shown month; when
// they are all selected already it clears them. It never creates a standing rule.
export const toggleWeekday = (
    grid: readonly GridCell[],
    selected: ReadonlySet<string>,
    weekdayIndex: number,
): ReadonlySet<string> => {
    const dates = gridDays(grid)
        .filter(day => day.weekdayIndex === weekdayIndex && day.selectable)
        .map(day => day.date)
    if (dates.length === 0) return selected
    const next = new Set(selected)
    if (dates.every(date => next.has(date))) {
        for (const date of dates) next.delete(date)
    } else {
        for (const date of dates) next.add(date)
    }
    return next
}

// After a refetch a selected day may have become unselectable (week published).
export const pruneSelection = (
    grid: readonly GridCell[],
    selected: ReadonlySet<string>,
): ReadonlySet<string> => {
    const valid = new Set(
        gridDays(grid)
            .filter(day => day.selectable)
            .map(day => day.date),
    )
    const kept = [...selected].filter(date => valid.has(date))
    return kept.length === selected.size ? selected : new Set(kept)
}

// ---------------------------------------------------------------- "Svaret gjelder"

export interface ScopeOption {
    key: string
    label: string
    // Normalised title (trimmed, lower case).
    title: string
    // Set only when the same title exists in more than one group.
    groupId: number | null
}

const normaliseTitle = (title: string): string => title.trim().toLowerCase()

// One option per distinct title in the shown month, not counting "Alle skift". The same
// title in two groups gives one option per group, named "Dagskift (Stjerne)".
export const buildScopeOptions = (shifts: readonly WishCalendarShift[]): ScopeOption[] => {
    const groupsByTitle = new Map<string, Set<number>>()
    for (const shift of shifts) {
        const title = normaliseTitle(shift.title)
        groupsByTitle.set(title, (groupsByTitle.get(title) ?? new Set()).add(shift.group_id))
    }
    const options = new Map<string, ScopeOption>()
    for (const shift of shifts) {
        const title = normaliseTitle(shift.title)
        const split = (groupsByTitle.get(title)?.size ?? 0) > 1
        const key = split ? `${title}|${shift.group_id}` : title
        if (options.has(key)) continue
        const name = shift.title.trim()
        options.set(key, {
            key,
            title,
            groupId: split ? shift.group_id : null,
            label: split ? `${name} (${shift.group_name})` : name,
        })
    }
    return [...options.values()]
}

// "Alle skift" plus the title options only helps when there is more than one title.
export const hasScopeChoice = (options: readonly ScopeOption[]): boolean => options.length > 1

// An unknown key (the month changed) falls back to all shifts.
export const findScope = (options: readonly ScopeOption[], key: string): ScopeOption | null =>
    options.find(option => option.key === key) ?? null

const matchesScope = (shift: WishCalendarShift, scope: ScopeOption | null): boolean =>
    scope === null ||
    (normaliseTitle(shift.title) === scope.title &&
        (scope.groupId === null || shift.group_id === scope.groupId))

// ---------------------------------------------------------------- what an answer changes

// The shifts a save would touch: selected days times the chosen scope, only shifts that
// accept wishes and are not past.
export const affectedShifts = (
    view: WishCalendarView,
    selected: ReadonlySet<string>,
    scope: ScopeOption | null,
): WishCalendarShift[] =>
    view.shifts.filter(
        shift => selected.has(shift.day) && isSelectableShift(shift) && matchesScope(shift, scope),
    )

export const affectedShiftIds = (
    view: WishCalendarView,
    selected: ReadonlySet<string>,
    scope: ScopeOption | null,
): ReadonlySet<number> =>
    new Set(affectedShifts(view, selected, scope).map(shift => shift.shift_id))

// null = nothing to send. `answer: null` clears ("Fjern svar").
export const buildAnswerBatch = (
    shifts: readonly WishCalendarShift[],
    answer: WishAnswer | null,
): WishAnswersRequest | null =>
    shifts.length === 0
        ? null
        : { answers: shifts.map(shift => ({ shift_id: shift.shift_id, answer })) }

// ---------------------------------------------------------------- default month

export const hasOpenShifts = (view: WishCalendarView): boolean =>
    view.shifts.some(isSelectableShift)

export type DefaultMonthStep = { kind: "done"; month: string } | { kind: "probe"; month: string }

// The current month if any of its shifts accepts wishes, otherwise the first listed month
// that has one, otherwise the current month. The server sends one month per request, so
// this says which month to fetch next (`probe`) until it can answer (`done`).
export const resolveDefaultMonth = (
    current: WishCalendarView,
    fetched: Readonly<Record<string, WishCalendarView>>,
): DefaultMonthStep => {
    if (hasOpenShifts(current)) return { kind: "done", month: current.month }
    for (const { month } of current.months) {
        if (month === current.month) continue
        const view = fetched[month]
        if (!view) return { kind: "probe", month }
        if (hasOpenShifts(view)) return { kind: "done", month }
    }
    return { kind: "done", month: current.month }
}

// ---------------------------------------------------------------- text

export const formatMonthName = (month: string, locale: string): string => {
    const { year, monthIndex } = parseMonth(month)
    return new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
        new Date(Date.UTC(year, monthIndex, 1)),
    )
}

// Monday first, like the grid. 2024-01-01 was a Monday.
export const formatWeekday = (
    weekdayIndex: number,
    locale: string,
    style: "narrow" | "long",
): string =>
    new Intl.DateTimeFormat(locale, { weekday: style, timeZone: "UTC" }).format(
        new Date(Date.UTC(2024, 0, 1 + weekdayIndex)),
    )

export interface DayWords {
    monthName: string
    // Text equivalents of the dot colours.
    answers: Record<WishAnswer | "none", string>
    noShifts: string
    published: string
    past: string
    ownShift: string
}

// "4. desember: Dagskift vil, Kveldsskift kan ikke": every colour has a text equivalent.
export const describeDay = (day: WishDay, words: DayWords): string => {
    const head = `${day.dayNumber}. ${words.monthName}`
    const parts = day.dots.map(dot => `${dot.title} ${words.answers[dot.answer ?? "none"]}`)
    if (parts.length === 0) parts.push(words.noShifts)
    if (day.blockedReason === "published") parts.push(words.published)
    if (day.blockedReason === "past") parts.push(words.past)
    if (day.hasOwnShift) parts.push(words.ownShift)
    return `${head}: ${parts.join(", ")}`
}

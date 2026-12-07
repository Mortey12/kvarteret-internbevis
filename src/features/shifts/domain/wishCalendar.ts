import type {
    OwnPlacement,
    ShiftGroup,
    WishAnswer,
    WishItem,
} from "@/features/shifts/domain/shiftsSchemas"
import { osloDayKey } from "@/features/shifts/domain/shiftsView"

// Pure logic for the wish calendar. Every date here is a "YYYY-MM-DD" Oslo date; no device
// time zone is ever used for a day.

export type { WishAnswer }

export interface WishCalendarShift {
    shift_id: number
    group_id: number
    group_name: string
    title: string
    starts_at: string
    // Oslo date of starts_at.
    day: string
    answer: WishAnswer | null
    // Personal lists only shifts in draft weeks, which take answers until they start.
    accepts_wishes: boolean
    past: boolean
}

export interface WishCalendarView {
    month: string
    // The months the volunteer can step between, this month first.
    months: { month: string }[]
    shifts: WishCalendarShift[]
    // Days with one of the volunteer's own placements.
    mine: { day: string }[]
}

export interface WishAnswerItem {
    shift_id: number
    answer: WishAnswer
}

const pad2 = (value: number): string => String(value).padStart(2, "0")

// This month and the next ones: answers only matter for weeks still being planned.
export const WISH_MONTHS_AHEAD = 3
export const wishMonths = (today: string, ahead = WISH_MONTHS_AHEAD): { month: string }[] => {
    const year = Number(today.slice(0, 4))
    const monthIndex = Number(today.slice(5, 7)) - 1
    return Array.from({ length: ahead + 1 }, (_, offset) => {
        const date = new Date(Date.UTC(year, monthIndex + offset, 1))
        return { month: `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}` }
    })
}

// One month view from Personal's wish list (draft-week shifts of the month), the
// volunteer's bars for their names, and their placements for the "own shift" mark.
export const buildWishCalendarView = (args: {
    month: string
    today: string
    wishes: readonly WishItem[]
    groups: readonly ShiftGroup[]
    placements: readonly OwnPlacement[]
    now: Date
}): WishCalendarView => {
    const names = new Map(args.groups.map(group => [group.group_id, group.name]))
    return {
        month: args.month,
        months: wishMonths(args.today),
        shifts: args.wishes.map(wish => {
            const past = Date.parse(wish.starts_at) <= args.now.getTime()
            return {
                shift_id: wish.shift_id,
                group_id: wish.group_id,
                group_name: names.get(wish.group_id) ?? "",
                title: wish.title,
                starts_at: wish.starts_at,
                day: osloDayKey(wish.starts_at),
                answer: wish.answer,
                accepts_wishes: !past,
                past,
            }
        }),
        mine: args.placements
            .map(placement => ({ day: osloDayKey(placement.starts_at) }))
            .filter(own => own.day.startsWith(args.month)),
    }
}

export const ALL_SCOPE = "all"

// ---------------------------------------------------------------- grid

export interface WishDot {
    shiftId: number
    title: string
    groupId: number
    groupName: string
    // 1-based place among the shifts of the same bar on the same day, by starts_at.
    position: number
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

// The place of each shift among the shifts of its own bar on its own day (1, 2, ...), in the
// order of starts_at. This is what "1. skift" means; the shift's title plays no part.
export const shiftPositions = (shifts: readonly WishCalendarShift[]): Map<number, number> => {
    const seen = new Map<string, number>()
    const positions = new Map<number, number>()
    for (const shift of [...shifts].sort(byStart)) {
        const slot = `${shift.day}|${shift.group_id}`
        const position = (seen.get(slot) ?? 0) + 1
        seen.set(slot, position)
        positions.set(shift.shift_id, position)
    }
    return positions
}

export const isSelectableShift = (shift: WishCalendarShift): boolean =>
    shift.accepts_wishes && !shift.past

export const buildMonthGrid = (view: WishCalendarView): GridCell[] => {
    const { year, monthIndex } = parseMonth(view.month)
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
    const firstWeekday = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7
    const cells: GridCell[] = Array.from({ length: firstWeekday }, () => null)
    const ownDays = new Set(view.mine.map(own => own.day))
    const positions = shiftPositions(view.shifts)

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
                groupId: shift.group_id,
                groupName: shift.group_name,
                position: positions.get(shift.shift_id) ?? 1,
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
    groupId: number
    // null = every shift of the bar (a bar with one shift a day).
    position: number | null
}

export interface ScopeWords {
    // "2. skift"
    position: (n: number) => string
    // "Stjerne 2. skift"
    barPosition: (bar: string, n: number) => string
}

// Options after "Alle skift", by place in the day within each bar (never by title).
// One bar: "1. skift" ... up to its largest day, none when no day has more than one shift.
// Several bars, in the order they first appear: per bar one option per place when the bar
// has more than one shift on some day, otherwise a single option named after the bar.
export const buildScopeOptions = (
    shifts: readonly WishCalendarShift[],
    words: ScopeWords,
): ScopeOption[] => {
    const positions = shiftPositions(shifts)
    const bars = new Map<number, { name: string; max: number }>()
    for (const shift of shifts) {
        const bar = bars.get(shift.group_id) ?? { name: shift.group_name, max: 0 }
        bar.max = Math.max(bar.max, positions.get(shift.shift_id) ?? 1)
        bars.set(shift.group_id, bar)
    }
    const options: ScopeOption[] = []
    const single = bars.size === 1
    for (const [groupId, bar] of bars) {
        if (bar.max > 1) {
            for (let n = 1; n <= bar.max; n++) {
                options.push({
                    key: `${groupId}:${n}`,
                    groupId,
                    position: n,
                    label: single ? words.position(n) : words.barPosition(bar.name, n),
                })
            }
        } else if (!single) {
            options.push({ key: `${groupId}:bar`, groupId, position: null, label: bar.name })
        }
    }
    return options
}

// The row is hidden when there is nothing to choose between.
export const hasScopeChoice = (options: readonly ScopeOption[]): boolean => options.length > 0

// An unknown key (the month changed) falls back to all shifts.
export const findScope = (options: readonly ScopeOption[], key: string): ScopeOption | null =>
    options.find(option => option.key === key) ?? null

const matchesScope = (
    shift: WishCalendarShift,
    positions: ReadonlyMap<number, number>,
    scope: ScopeOption | null,
): boolean =>
    scope === null ||
    (shift.group_id === scope.groupId &&
        (scope.position === null || positions.get(shift.shift_id) === scope.position))

// ---------------------------------------------------------------- what an answer changes

// The shifts a save would touch: selected days times the chosen bar and place, only shifts that
// accept wishes and are not past.
export const affectedShifts = (
    view: WishCalendarView,
    selected: ReadonlySet<string>,
    scope: ScopeOption | null,
): WishCalendarShift[] => {
    const positions = shiftPositions(view.shifts)
    return view.shifts.filter(
        shift =>
            selected.has(shift.day) &&
            isSelectableShift(shift) &&
            matchesScope(shift, positions, scope),
    )
}

export const affectedShiftIds = (
    view: WishCalendarView,
    selected: ReadonlySet<string>,
    scope: ScopeOption | null,
): ReadonlySet<number> =>
    new Set(affectedShifts(view, selected, scope).map(shift => shift.shift_id))

// null = nothing to send. Personal has no "no answer": an answer is want, can or cannot.
export const buildAnswerBatch = (
    shifts: readonly WishCalendarShift[],
    answer: WishAnswer,
): { answers: WishAnswerItem[] } | null =>
    shifts.length === 0
        ? null
        : { answers: shifts.map(shift => ({ shift_id: shift.shift_id, answer })) }

// ---------------------------------------------------------------- default month

// Nothing in the shown month can be changed (earlier months, or every week published).
export const hasSelectableDay = (grid: readonly GridCell[]): boolean =>
    gridDays(grid).some(day => day.selectable)

export const GRID_WEEK_ROWS = 6

// Previous and next month in the server's list; null at the ends (and for an unknown month).
export const neighbourMonths = (
    months: readonly { month: string }[],
    current: string,
): { previous: string | null; next: string | null } => {
    const index = months.findIndex(option => option.month === current)
    if (index < 0) return { previous: null, next: null }
    return { previous: months[index - 1]?.month ?? null, next: months[index + 1]?.month ?? null }
}

export const hasOpenShifts = (view: WishCalendarView): boolean =>
    view.shifts.some(isSelectableShift)

export type DefaultMonthStep = { kind: "done"; month: string } | { kind: "probe"; month: string }

// The current month if any of its shifts accepts wishes, otherwise the first month AFTER it
// in the list that has one, otherwise the current month. Earlier months (read only) are
// never looked at. The server sends one month per request, so this says which month to
// fetch next (`probe`, always the next one forward) until it can answer (`done`).
export const resolveDefaultMonth = (
    current: WishCalendarView,
    fetched: Readonly<Record<string, WishCalendarView>>,
): DefaultMonthStep => {
    if (hasOpenShifts(current)) return { kind: "done", month: current.month }
    const index = current.months.findIndex(option => option.month === current.month)
    if (index < 0) return { kind: "done", month: current.month }
    for (const { month } of current.months.slice(index + 1)) {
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

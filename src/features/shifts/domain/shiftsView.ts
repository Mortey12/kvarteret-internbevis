import { osloWallClock } from "@/shared/time/osloTime"

// Pure view helpers for Skiftlista. Personal sends instants (ISO strings); every day and
// clock time shown here is Oslo time, whatever the phone's own time zone.

export type ShiftTabId = "mine" | "open" | "wishes"
export const SHIFT_TABS: readonly ShiftTabId[] = ["wishes", "mine", "open"]

export const isShiftTabId = (value: string | null | undefined): value is ShiftTabId =>
    SHIFT_TABS.includes(value as ShiftTabId)

export const withTabCount = (label: string, count: number | undefined): string =>
    count === undefined ? label : `${label} (${count})`

const pad = (value: number): string => String(value).padStart(2, "0")

// "YYYY-MM-DD" in Oslo.
export const osloDayKey = (instant: string | Date): string => {
    const clock = osloWallClock(typeof instant === "string" ? new Date(instant) : instant)
    return `${clock.year}-${pad(clock.month)}-${pad(clock.day)}`
}

// "HH:MM" in Oslo.
export const osloClock = (instant: string): string => {
    const clock = osloWallClock(new Date(instant))
    return `${pad(clock.hour)}:${pad(clock.minute)}`
}

export const formatTimeRange = (startsAt: string, endsAt: string): string =>
    `${osloClock(startsAt)}–${osloClock(endsAt)}`

// "fredag 15. januar" or "Friday 15 January"; the day key is already an Oslo date.
export const formatDayLabel = (dayKey: string, language: string): string =>
    new Intl.DateTimeFormat(language === "en" ? "en-GB" : "nb-NO", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC",
    }).format(new Date(`${dayKey}T12:00:00Z`))

export const addDays = (dayKey: string, days: number): string => {
    const date = new Date(`${dayKey}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() + days)
    return date.toISOString().slice(0, 10)
}

export interface DayGroup<T> {
    day: string
    items: T[]
}

// Groups by Oslo day, in start order.
export const groupByDay = <T extends { starts_at: string }>(items: readonly T[]): DayGroup<T>[] => {
    const groups: DayGroup<T>[] = []
    const sorted = [...items].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    for (const item of sorted) {
        const day = osloDayKey(item.starts_at)
        const last = groups[groups.length - 1]
        if (last && last.day === day) last.items.push(item)
        else groups.push({ day, items: [item] })
    }
    return groups
}

// Free places are asked for in windows: two weeks first, more on request, at most the
// server's 62 days.
export const OPEN_DAYS_DEFAULT = 14
export const OPEN_DAYS_MAX = 62

export const nextOpenDays = (days: number): number =>
    Math.min(OPEN_DAYS_MAX, days + OPEN_DAYS_DEFAULT)

export const freePlacesWindow = (today: string, days: number): { first: string; last: string } => ({
    first: today,
    last: addDays(today, Math.min(days, OPEN_DAYS_MAX) - 1),
})

// A leader's shared link to a bar's free places on one day.
export interface DayLink {
    groupId: number
    day: string
}

// The link's bar and day ("YYYY-MM-DD"), or null when either is missing or not valid.
export const parseDayLink = (
    bar: string | null | undefined,
    day: string | null | undefined,
): DayLink | null => {
    if (!bar || !day || !/^[1-9]\d{0,9}$/.test(bar) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
        return null
    }
    // Rejects dates that do not exist, such as 2026-02-30.
    if (addDays(day, 0) !== day) return null
    return { groupId: Number(bar), day }
}

// Days of free places to ask for so the list reaches the day, within the server's limit.
export const openDaysFor = (today: string, day: string): number => {
    const ahead = Math.round(
        (Date.parse(`${day}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000,
    )
    return Math.min(OPEN_DAYS_MAX, Math.max(OPEN_DAYS_DEFAULT, ahead + 1))
}

// Shifts still to come, own placements first by start.
export const isUpcoming = (item: { ends_at: string }, now: Date): boolean =>
    Date.parse(item.ends_at) > now.getTime()

// "A", "A og B", "A, B og C" ("and" in English).
export const joinNames = (names: readonly string[], and: string): string =>
    names.length <= 1
        ? (names[0] ?? "")
        : `${names.slice(0, -1).join(", ")} ${and} ${names[names.length - 1]}`

const DAY_MS = 24 * 60 * 60 * 1000

// Absence less than a day before the shift: the leaders may not see it in time, so the
// volunteer is told to message the skiftleder directly as well. It is never refused.
export const isLateAbsence = (item: { starts_at: string }, now: Date): boolean =>
    Date.parse(item.starts_at) - now.getTime() < DAY_MS

interface QualificationLike {
    group_id: number
    place_kind: string
    status: string
}

// The trainee switches to show under one qualification. Only an approved skiftleder trains
// new skjenkere and new skiftledere, so both switches sit under the skiftleder row. Personal
// keeps "trains new skjenkere" on the skjenker qualification; a skjenker qualification in a
// parent group (Skjenkegruppen) counts in every bar under it, and the app does not know the
// group tree, so the one in the same group is used, else any approved one. Other kinds (kokk)
// keep their own switch.
export const traineeSwitches = <T extends QualificationLike>(item: T, all: readonly T[]): T[] => {
    if (item.status !== "approved" || item.place_kind === "skjenker") return []
    if (item.place_kind !== "skiftleder") return [item]
    const skjenker = all.filter(q => q.place_kind === "skjenker" && q.status === "approved")
    const forSkjenkere = skjenker.find(q => q.group_id === item.group_id) ?? skjenker[0]
    return forSkjenkere ? [forSkjenkere, item] : [item]
}

import {
    canChooseTrainees,
    formatDayLabel,
    formatTimeRange,
    freePlacesWindow,
    groupByDay,
    isLateAbsence,
    isShiftTabId,
    nextOpenDays,
    OPEN_DAYS_MAX,
    osloDayKey,
    withTabCount,
} from "@/features/shifts/domain/shiftsView"

describe("shiftsView", () => {
    it("uses Oslo days and clock times, whatever the phone's time zone", () => {
        // 23:30 UTC in January is 00:30 the next day in Oslo.
        expect(osloDayKey("2027-01-14T23:30:00Z")).toBe("2027-01-15")
        expect(formatTimeRange("2027-01-15T19:00:00Z", "2027-01-16T02:00:00Z")).toBe("20:00–03:00")
        // Summer time: UTC+2.
        expect(formatTimeRange("2027-06-15T18:00:00Z", "2027-06-15T22:00:00Z")).toBe("20:00–00:00")
    })

    it("names the day in Norwegian or English", () => {
        expect(formatDayLabel("2027-01-15", "no")).toBe("fredag 15. januar")
        expect(formatDayLabel("2027-01-15", "en")).toBe("Friday 15 January")
    })

    it("groups by Oslo day in start order", () => {
        const groups = groupByDay([
            { id: 2, starts_at: "2027-01-15T19:00:00Z" },
            { id: 1, starts_at: "2027-01-15T10:00:00Z" },
            { id: 3, starts_at: "2027-01-16T10:00:00Z" },
        ])
        expect(groups.map(group => [group.day, group.items.map(item => item.id)])).toEqual([
            ["2027-01-15", [1, 2]],
            ["2027-01-16", [3]],
        ])
    })

    it("asks for free places in windows up to the server's limit", () => {
        expect(freePlacesWindow("2027-01-10", 14)).toEqual({
            first: "2027-01-10",
            last: "2027-01-23",
        })
        expect(nextOpenDays(56)).toBe(OPEN_DAYS_MAX)
        expect(freePlacesWindow("2027-01-10", 100).last).toBe("2027-03-12")
    })

    it("knows its tabs and counts", () => {
        expect(isShiftTabId("mine")).toBe(true)
        expect(isShiftTabId("courses")).toBe(false)
        expect(withTabCount("Mine", 3)).toBe("Mine (3)")
        expect(withTabCount("Mine", undefined)).toBe("Mine")
    })

    it("offers the trainee choice only where it counts", () => {
        const sl = { group_id: 7, place_kind: "skiftleder", status: "approved" }
        const skjenker = { group_id: 7, place_kind: "skjenker", status: "approved" }
        const kokk = { group_id: 7, place_kind: "kokk", status: "approved" }
        expect(canChooseTrainees(sl, [sl, skjenker])).toBe(true)
        expect(canChooseTrainees(skjenker, [sl, skjenker])).toBe(true)
        // A skjenker who is not an approved skiftleder does not train new people.
        expect(canChooseTrainees(skjenker, [skjenker])).toBe(false)
        // Skjenker in Skjenkegruppen (1) and skiftleder in a bar under it (7) counts in Personal.
        const parentSkjenker = { ...skjenker, group_id: 1 }
        expect(canChooseTrainees(parentSkjenker, [sl, parentSkjenker])).toBe(true)
        expect(canChooseTrainees(kokk, [kokk])).toBe(true)
        expect(canChooseTrainees({ ...sl, status: "in_training" }, [sl])).toBe(false)
    })
})

describe("isLateAbsence", () => {
    const now = new Date("2026-12-10T12:00:00Z")
    it("is late under 24 hours before the start, also after it started", () => {
        expect(isLateAbsence({ starts_at: "2026-12-11T11:59:00Z" }, now)).toBe(true)
        expect(isLateAbsence({ starts_at: "2026-12-10T10:00:00Z" }, now)).toBe(true)
    })
    it("is not late a day or more before", () => {
        expect(isLateAbsence({ starts_at: "2026-12-11T12:00:00Z" }, now)).toBe(false)
    })
})

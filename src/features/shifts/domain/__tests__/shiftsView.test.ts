import {
    formatDayLabel,
    formatTimeRange,
    freePlacesWindow,
    groupByDay,
    isLateAbsence,
    isShiftTabId,
    joinNames,
    nextOpenDays,
    OPEN_DAYS_DEFAULT,
    OPEN_DAYS_MAX,
    openDaysFor,
    osloDayKey,
    parseDayLink,
    traineeSwitches,
    withTabCount,
} from "@/features/shifts/domain/shiftsView"

describe("shiftsView", () => {
    it("reads a leader's day link and turns down anything else", () => {
        expect(parseDayLink("7", "2026-12-08")).toEqual({ groupId: 7, day: "2026-12-08" })
        expect(parseDayLink("7", "2026-02-30")).toBeNull()
        expect(parseDayLink("7", "08.12.2026")).toBeNull()
        expect(parseDayLink("0", "2026-12-08")).toBeNull()
        expect(parseDayLink("7x", "2026-12-08")).toBeNull()
        expect(parseDayLink(null, "2026-12-08")).toBeNull()
        expect(parseDayLink("7", undefined)).toBeNull()
    })

    it("asks for enough days to reach the linked day, within the limit", () => {
        expect(openDaysFor("2026-12-07", "2026-12-08")).toBe(OPEN_DAYS_DEFAULT)
        expect(openDaysFor("2026-12-07", "2026-12-31")).toBe(25)
        expect(openDaysFor("2026-12-07", "2027-06-01")).toBe(OPEN_DAYS_MAX)
    })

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

    it("puts both trainee switches under an approved skiftleder", () => {
        const sl = { group_id: 7, place_kind: "skiftleder", status: "approved" }
        const skjenker = { group_id: 1, place_kind: "skjenker", status: "approved" }
        const kokk = { group_id: 8, place_kind: "kokk", status: "approved" }
        expect(traineeSwitches(sl, [sl, skjenker])).toEqual([skjenker, sl])
        // A skjenker row never has a switch: only skiftledere train new skjenkere.
        expect(traineeSwitches(skjenker, [sl, skjenker])).toEqual([])
        expect(traineeSwitches(skjenker, [skjenker])).toEqual([])
        // The skjenker qualification in the skiftleder's own group wins over the parent's.
        const own = { ...skjenker, group_id: 7 }
        expect(traineeSwitches(sl, [skjenker, own, sl])).toEqual([own, sl])
        expect(traineeSwitches(sl, [sl])).toEqual([sl])
        expect(traineeSwitches(kokk, [kokk])).toEqual([kokk])
        expect(traineeSwitches({ ...sl, status: "in_training" }, [skjenker])).toEqual([])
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

describe("joinNames", () => {
    it("joins with commas and the last with the word for and", () => {
        expect(joinNames([], "og")).toBe("")
        expect(joinNames(["A"], "og")).toBe("A")
        expect(joinNames(["A", "B"], "og")).toBe("A og B")
        expect(joinNames(["A", "B", "C"], "and")).toBe("A, B and C")
    })
})

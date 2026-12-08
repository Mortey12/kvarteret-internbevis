import i18n from "i18next"
import { createShiftsApiError, toShiftsApiError } from "@/features/shifts/domain/shiftsError"
import {
    describeRefusal,
    describeShiftsError,
    describeWarning,
    placeKindLabel,
} from "@/features/shifts/ui/components/ShiftsErrorText"

const t = i18n.t.bind(i18n)

describe("Skiftlista texts from Personal's codes", () => {
    afterEach(() => i18n.changeLanguage("no"))

    it("turns a code and its data into a sentence", () => {
        expect(describeRefusal({ code: "not_qualified", data: { place_kind: "kokk" } }, t)).toBe(
            "Du er ikke kvalifisert som Kokk her.",
        )
        expect(
            describeShiftsError(toShiftsApiError(409, { code: "place_taken", data: {} }), t),
        ).toBe("Noen andre har tatt plassen.")
    })

    it("has every text in English too", async () => {
        await i18n.changeLanguage("en")
        expect(describeRefusal({ code: "overlapping_shift", data: { shift_id: 4 } }, t)).toBe(
            "You have another shift at the same time.",
        )
        expect(placeKindLabel("skiftleder", t)).toBe("Shift leader")
    })

    it("never shows a blank line for a code it does not know", () => {
        expect(describeRefusal({ code: "added_later", data: {} }, t)).toBe("Ikke mulig akkurat nå.")
        expect(placeKindLabel("bartender2", t)).toBe("bartender2")
    })

    it("shows only the warnings meant for the volunteer", () => {
        expect(
            describeWarning(
                { code: "multiple_shifts_on_day", severity: "info", data: { day: "2027-01-15" } },
                t,
            ),
        ).toBe("Du har et annet skift samme dag.")
        expect(
            describeWarning({ code: "shift_uncovered", severity: "warning", data: {} }, t),
        ).toBeNull()
    })

    it("uses the general wording for network trouble and expired logins", () => {
        expect(describeShiftsError(new Error("offline"), t)).toBe(
            "Kunne ikke hente skift. Prøv igjen.",
        )
        expect(
            describeShiftsError(
                createShiftsApiError({ kind: "auth", message: "401", status: 401 }),
                t,
            ),
        ).toBe("Innloggingen din er utløpt. Logg ut og inn igjen for å se skift.")
    })

    it("says when the overlapping shift is in a week that is not published yet", () => {
        expect(
            describeRefusal(
                { code: "overlapping_shift", data: { shift_id: 1, unpublished: true } },
                t,
            ),
        ).toBe("Du er satt opp på et annet skift samtidig, i en uke som ikke er publisert ennå.")
        expect(
            describeRefusal(
                { code: "overlapping_shift", data: { shift_id: 1, unpublished: false } },
                t,
            ),
        ).toBe("Du har et annet skift samtidig.")
    })
})

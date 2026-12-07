import { toShiftsApiError } from "@/features/shifts/domain/shiftsError"

describe("toShiftsApiError", () => {
    it.each([
        [401, "auth"],
        [403, "forbidden"],
        [404, "not-found"],
        [409, "conflict"],
        [422, "validation"],
        [500, "server"],
        [418, "unexpected"],
    ])("maps %s to %s", (status, kind) => {
        expect(toShiftsApiError(status, { code: "x", data: {} })).toMatchObject({ kind, status })
    })

    it("keeps Personal's code and data", () => {
        const error = toShiftsApiError(409, {
            code: "age_requirement_not_met",
            data: { min_age: 20 },
            added_later: true,
        })
        expect(error).toMatchObject({ code: "age_requirement_not_met", data: { min_age: 20 } })
    })

    it("has no code when the body is not Personal's error shape", () => {
        expect(toShiftsApiError(422, { detail: [{ msg: "bad" }] })).toMatchObject({
            code: null,
            data: {},
        })
        expect(toShiftsApiError(500, undefined).code).toBeNull()
    })
})

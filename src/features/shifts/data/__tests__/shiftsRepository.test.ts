jest.mock("@/core/storage/sessionStorage", () => ({
    SESSION_STORAGE_KEYS: { accessToken: "accessToken" },
    setSessionValue: jest.fn(),
}))

jest.mock("@/core/observability", () => ({
    createClientRequestId: () => "request-id",
    emitOperationalDiagnostic: jest.fn(),
}))

import { setSessionValue } from "@/core/storage/sessionStorage"
import { createShiftsRepository } from "@/features/shifts/data/shiftsRepository"
import { isShiftsApiError } from "@/features/shifts/domain/shiftsError"

const BASE = "https://personal.samfunnetibergen.no/api/v1/mobile-card"

const response = (
    status: number,
    body: unknown,
    headers: Record<string, string> = {},
): Partial<Response> => ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: () => (body === undefined ? Promise.reject(new Error("no body")) : Promise.resolve(body)),
})

const freePlace = {
    place_id: 31,
    place_kind: "skjenker",
    shift_id: 21,
    group_id: 7,
    title: "Kveldsskift",
    venue: "Stjernesalen",
    starts_at: "2027-01-15T19:00:00Z",
    ends_at: "2027-01-16T02:00:00Z",
    free: 2,
    allowed: false,
    refusals: [{ code: "prerequisite_not_met", data: { course_id: 3 }, later_field: 1 }],
    action: "request",
    requested: false,
    // A field a later backend adds must never break parsing (ADR-0001).
    added_later: { nested: true },
}

describe("shiftsRepository", () => {
    const originalFetch = global.fetch
    const session = {
        getSessionToken: jest.fn(async () => "token-1"),
        renewSessionToken: jest.fn(async () => "token-2"),
    }

    beforeEach(() => {
        global.fetch = jest.fn() as typeof fetch
        jest.clearAllMocks()
        session.getSessionToken.mockResolvedValue("token-1")
    })

    afterAll(() => {
        global.fetch = originalFetch
    })

    it("lists free places with the session token and ignores unknown fields", async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue(response(200, [freePlace]))

        const places = await createShiftsRepository(session).listFreePlaces(
            "2027-01-11",
            "2027-01-24",
        )

        expect(global.fetch).toHaveBeenCalledWith(
            `${BASE}/shifts/free-places?first=2027-01-11&last=2027-01-24`,
            expect.objectContaining({
                method: "GET",
                headers: expect.objectContaining({ Authorization: "Bearer token-1" }),
            }),
        )
        expect(places[0].action).toBe("request")
        expect(places[0].refusals[0]).toEqual({
            code: "prerequisite_not_met",
            data: { course_id: 3 },
        })
        expect(places[0]).not.toHaveProperty("added_later")
    })

    it("reads an unknown action as none instead of failing", async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue(
            response(200, [{ ...freePlace, action: "swap" }]),
        )
        const places = await createShiftsRepository(session).listFreePlaces("a", "b")
        expect(places[0].action).toBeNull()
    })

    it("turns Personal's error code into the error", async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue(
            response(409, { code: "place_taken", data: {} }),
        )
        const error = await createShiftsRepository(session)
            .takePlace(31)
            .catch((e: unknown) => e)
        expect(isShiftsApiError(error)).toBe(true)
        expect(error).toMatchObject({ kind: "conflict", code: "place_taken", status: 409 })
    })

    it("sends wishes and accepts 204 No Content", async () => {
        ;(global.fetch as jest.Mock).mockResolvedValue(response(204, undefined))
        await expect(
            createShiftsRepository(session).setWishes([{ shift_id: 21, answer: "want" }]),
        ).resolves.toBeUndefined()
        expect(global.fetch).toHaveBeenCalledWith(
            `${BASE}/shifts/wishes`,
            expect.objectContaining({
                method: "PUT",
                body: JSON.stringify({ answers: [{ shift_id: 21, answer: "want" }] }),
            }),
        )
    })

    it("renews the session once on 401 and keeps a renewed token", async () => {
        ;(global.fetch as jest.Mock)
            .mockResolvedValueOnce(response(401, { code: "not_permitted", data: {} }))
            .mockResolvedValueOnce(response(200, [], { "x-mobile-card-session-token": "token-3" }))

        await expect(createShiftsRepository(session).listPlacements()).resolves.toEqual([])

        expect(session.renewSessionToken).toHaveBeenCalledTimes(1)
        expect((global.fetch as jest.Mock).mock.calls[1][1].headers.Authorization).toBe(
            "Bearer token-2",
        )
        expect(setSessionValue).toHaveBeenCalledWith("accessToken", "token-3")
    })

    it("fails as auth without a session", async () => {
        session.getSessionToken.mockResolvedValue(null as unknown as string)
        await expect(createShiftsRepository(session).listGroups()).rejects.toMatchObject({
            kind: "auth",
        })
        expect(global.fetch).not.toHaveBeenCalled()
    })
})

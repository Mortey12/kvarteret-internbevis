jest.mock("@/app/providers/SessionProvider", () => ({
    useSession: () => ({ user: { id: 41 } }),
}))
const mockRepository = {}
jest.mock("@/features/shifts/vm/useShiftsRepository", () => ({
    useShiftsRepository: () => mockRepository,
}))

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react-native"
import type React from "react"
import { createShiftsApiError } from "@/features/shifts/domain/shiftsError"
import { shiftActions } from "@/features/shifts/vm/shiftActions"
import { useShiftActions } from "@/features/shifts/vm/useShiftActions"

const setup = () => {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { gcTime: 0 }, mutations: { gcTime: 0 } },
    })
    const invalidate = jest.spyOn(queryClient, "invalidateQueries")
    const wrapper = ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    return { invalidate, ...renderHook(() => useShiftActions(), { wrapper }) }
}

const invalidatedAreas = (invalidate: jest.SpyInstance): string[] =>
    invalidate.mock.calls.map(([filters]) => (filters?.queryKey as string[])[2])

describe("useShiftActions", () => {
    it("reports the notice and refetches free places, own placements and checks", async () => {
        const { result, invalidate } = setup()

        await act(async () => {
            await result.current.perform({ run: async () => ({}), notice: "taken" })
        })

        expect(result.current.feedback).toEqual({ kind: "success", notice: "taken" })
        expect(invalidatedAreas(invalidate).sort()).toEqual(["check", "mine", "open"])
    })

    it("keeps the 409 code and still refetches, plus the extra areas asked for", async () => {
        const { result, invalidate } = setup()
        const conflict = createShiftsApiError({
            kind: "conflict",
            message: "Skiftlista: place_taken (409)",
            status: 409,
            code: "place_taken",
        })

        let ok = true
        await act(async () => {
            ok = await result.current.perform({
                run: async () => {
                    throw conflict
                },
                notice: "requested",
                refresh: ["wishes"],
            })
        })

        expect(ok).toBe(false)
        expect(result.current.feedback).toEqual({ kind: "error", error: conflict })
        expect(invalidatedAreas(invalidate).sort()).toEqual(["check", "mine", "open", "wishes"])
    })

    it("is busy while an action runs, so buttons can be disabled", async () => {
        const { result } = setup()
        let release: () => void = () => {}
        const gate = new Promise<void>(resolve => {
            release = resolve
        })

        let pending: Promise<boolean> = Promise.resolve(false)
        try {
            act(() => {
                pending = result.current.perform({ run: () => gate, notice: "saved" })
            })
            await waitFor(() => expect(result.current.isBusy).toBe(true))
        } finally {
            release()
        }
        await act(async () => {
            await pending
        })
        await waitFor(() => expect(result.current.isBusy).toBe(false))
    })

    it("asks for a shift with a want answer and takes it back with cannot", async () => {
        const setWishes = jest.fn(async () => null)
        const repository = { setWishes } as unknown as Parameters<
            ReturnType<typeof shiftActions.request>["run"]
        >[0]
        await shiftActions.request(9).run(repository)
        await shiftActions.withdrawRequest(9).run(repository)
        expect(setWishes.mock.calls).toEqual([
            [[{ shift_id: 9, answer: "want" }]],
            [[{ shift_id: 9, answer: "cannot" }]],
        ])
    })
})

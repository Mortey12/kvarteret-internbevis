import type { ShiftsRepository } from "@/features/shifts/data/shiftsRepository"
import type { ShiftNotice } from "@/features/shifts/domain/shiftNotice"

// One user action: what to call, what to say when it worked, and which extra lists it can
// change. Free places, own placements and place checks are always refetched.
export interface ShiftAction {
    run: (repository: ShiftsRepository) => Promise<unknown>
    notice: ShiftNotice
    refresh?: readonly ("wishes" | "qualifications")[]
    onSuccess?: () => void
}

// The volunteer's actions, ready for perform(). Asking for a shift is a "want" answer;
// "cannot" takes the request back (Personal's PUT /wishes in a published week).
export const shiftActions = {
    take: (placeId: number): ShiftAction => ({
        run: repository => repository.takePlace(placeId),
        notice: "taken",
    }),
    request: (shiftId: number): ShiftAction => ({
        run: repository => repository.setWishes([{ shift_id: shiftId, answer: "want" }]),
        notice: "requested",
        refresh: ["wishes"],
    }),
    withdrawRequest: (shiftId: number): ShiftAction => ({
        run: repository => repository.setWishes([{ shift_id: shiftId, answer: "cannot" }]),
        notice: "requestWithdrawn",
        refresh: ["wishes"],
    }),
    reportAbsence: (placementId: number, message?: string): ShiftAction => ({
        run: repository => repository.reportAbsence(placementId, message),
        notice: "absenceReported",
    }),
    withdrawAbsence: (placementId: number): ShiftAction => ({
        run: repository => repository.withdrawAbsence(placementId),
        notice: "absenceWithdrawn",
    }),
    setTakesTrainees: (groupId: number, placeKind: string, value: boolean): ShiftAction => ({
        run: repository => repository.setTakesTrainees(groupId, placeKind, value),
        notice: "saved",
        refresh: ["qualifications"],
    }),
}

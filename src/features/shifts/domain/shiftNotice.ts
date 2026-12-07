// What the screen says after an action went through. Texts live in translations.ts.
export type ShiftNotice =
    | "taken"
    | "requested"
    | "requestWithdrawn"
    | "absenceReported"
    | "absenceWithdrawn"
    | "saved"

const NOTICES: readonly ShiftNotice[] = [
    "taken",
    "requested",
    "requestWithdrawn",
    "absenceReported",
    "absenceWithdrawn",
    "saved",
]

export const isShiftNotice = (value: string | null | undefined): value is ShiftNotice =>
    NOTICES.includes(value as ShiftNotice)

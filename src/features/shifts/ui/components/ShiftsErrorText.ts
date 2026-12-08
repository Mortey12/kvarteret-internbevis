import type { TFunction } from "i18next"
import { isShiftsApiError } from "@/features/shifts/domain/shiftsError"
import type { ShiftsErrorBody, ShiftsWarning } from "@/features/shifts/domain/shiftsSchemas"

// Personal sends codes and data, never text (app/api/v1/shifts_responses.py). These are the
// codes a volunteer can meet; the text for each is in translations.ts.
const REFUSAL_KEYS: Readonly<Record<string, string>> = {
    not_permitted: "shiftsCodeNotPermitted",
    not_found: "shiftsCodeNotFound",
    group_not_enabled: "shiftsCodeGroupNotEnabled",
    week_not_published: "shiftsCodeWeekNotPublished",
    week_published: "shiftsCodeWeekPublished",
    shift_cancelled: "shiftsCodeShiftCancelled",
    shift_started: "shiftsCodeShiftStarted",
    shift_ended: "shiftsCodeShiftEnded",
    place_taken: "shiftsCodePlaceTaken",
    already_on_shift: "shiftsCodeAlreadyOnShift",
    overlapping_shift: "shiftsCodeOverlappingShift",
    not_in_pool: "shiftsCodeNotInPool",
    not_qualified: "shiftsCodeNotQualified",
    age_requirement_not_met: "shiftsCodeAgeRequirementNotMet",
    prerequisite_not_met: "shiftsCodePrerequisiteNotMet",
}

const WARNING_KEYS: Readonly<Record<string, string>> = {
    multiple_shifts_in_week: "shiftsWarningMultipleInWeek",
    multiple_shifts_on_day: "shiftsWarningMultipleOnDay",
}

const PLACE_KIND_KEYS: Readonly<Record<string, string>> = {
    skiftleder: "shiftsPlaceKindSkiftleder",
    skjenker: "shiftsPlaceKindSkjenker",
    kokk: "shiftsPlaceKindKokk",
}

// A kind Personal adds later is shown as it is sent.
export const placeKindLabel = (placeKind: string, t: TFunction): string =>
    Object.hasOwn(PLACE_KIND_KEYS, placeKind) ? t(PLACE_KIND_KEYS[placeKind]) : placeKind

const valuesFor = (data: Record<string, unknown>, t: TFunction): Record<string, unknown> => ({
    ...data,
    kind: typeof data.place_kind === "string" ? placeKindLabel(data.place_kind, t) : "",
    age: data.min_age,
})

// Why a place cannot be taken, or why an action was refused. Unknown codes get a plain
// "not possible" so a new rule in Personal never shows as a blank line.
export const describeRefusal = (refusal: ShiftsErrorBody, t: TFunction): string => {
    // The other shift is in a week that is not published yet, so it is not in Mine.
    if (refusal.code === "overlapping_shift" && refusal.data.unpublished === true) {
        return t("shiftsCodeOverlappingUnpublished")
    }
    return Object.hasOwn(REFUSAL_KEYS, refusal.code)
        ? t(REFUSAL_KEYS[refusal.code], valuesFor(refusal.data, t))
        : t("shiftsCodeUnknown")
}

// Warnings that matter to the volunteer; the rest are for the leaders and are not shown.
export const describeWarning = (warning: ShiftsWarning, t: TFunction): string | null =>
    Object.hasOwn(WARNING_KEYS, warning.code)
        ? t(WARNING_KEYS[warning.code], valuesFor(warning.data, t))
        : null

export const describeShiftsError = (error: unknown, t: TFunction): string => {
    if (isShiftsApiError(error)) {
        if (error.kind === "auth") return t("shiftsAuthError")
        if (error.code) return describeRefusal({ code: error.code, data: error.data }, t)
    }
    return t("shiftsLoadError")
}

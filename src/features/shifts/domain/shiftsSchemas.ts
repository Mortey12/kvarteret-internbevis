import { z } from "zod"

// Response schemas for Personal's Skiftlista routes under /api/v1/mobile-card/shifts
// (kvarteret-personal app/api/v1/mobile_shifts.py). Zod's default strip behaviour drops
// fields this app version does not know, so additive backend changes never break parsing
// (ADR-0001). Values that may grow on the server, such as place kinds and codes, are plain
// strings; the UI shows a fallback for values it does not know.

const isoDateTime = z.string().min(1)

export const wishAnswerSchema = z.enum(["want", "can", "cannot"])
export type WishAnswer = z.infer<typeof wishAnswerSchema>

// An unknown answer reads as "no answer" rather than failing the whole list.
const answerOrNull = wishAnswerSchema.nullable().catch(null)

// Errors and warnings are codes with data, never text; the app owns the wording.
export const shiftsErrorBodySchema = z.object({
    code: z.string(),
    data: z.record(z.string(), z.unknown()).catch({}).default({}),
})
export type ShiftsErrorBody = z.infer<typeof shiftsErrorBodySchema>

export const shiftsWarningSchema = z.object({
    code: z.string(),
    severity: z.string(),
    data: z.record(z.string(), z.unknown()).catch({}).default({}),
})
export type ShiftsWarning = z.infer<typeof shiftsWarningSchema>

export const shiftGroupSchema = z.object({
    group_id: z.number().int(),
    name: z.string(),
})
export type ShiftGroup = z.infer<typeof shiftGroupSchema>

// A free place a volunteer may take or ask for: one row per shift and place kind.
export const freePlaceSchema = z.object({
    place_id: z.number().int(),
    place_kind: z.string(),
    shift_id: z.number().int(),
    group_id: z.number().int(),
    title: z.string(),
    venue: z.string(),
    starts_at: isoDateTime,
    ends_at: isoDateTime,
    free: z.number().int(),
    allowed: z.boolean(),
    refusals: z.array(shiftsErrorBodySchema),
    // "take": take it now. "request": ask for the shift, a leader decides. null: neither.
    action: z.enum(["take", "request"]).nullable().catch(null),
    requested: z.boolean().default(false),
})
export type FreePlace = z.infer<typeof freePlaceSchema>

export const ownPlacementSchema = z.object({
    placement_id: z.number().int(),
    place_kind: z.string(),
    shift_id: z.number().int(),
    group_id: z.number().int(),
    title: z.string(),
    venue: z.string(),
    starts_at: isoDateTime,
    ends_at: isoDateTime,
    arrives_at: isoDateTime.nullable(),
    leaves_at: isoDateTime.nullable(),
    absent: z.boolean(),
    // Set on a training shift (Personal part 7b): whom this volunteer trains, or who trains
    // them. Missing from an older Personal.
    training: z
        .object({
            role: z.enum(["trainer", "trainee"]),
            people: z.array(z.object({ name: z.string(), place_kind: z.string() })),
        })
        .nullish(),
})
export type OwnPlacement = z.infer<typeof ownPlacementSchema>

export const placementSchema = z.object({
    placement_id: z.number().int(),
    place_id: z.number().int(),
    shift_id: z.number().int(),
    volunteer_id: z.number().int(),
    arrives_at: isoDateTime.nullable(),
    leaves_at: isoDateTime.nullable(),
    absent: z.boolean(),
})
export type Placement = z.infer<typeof placementSchema>

export const placementResultSchema = z.object({
    placement: placementSchema,
    warnings: z.array(shiftsWarningSchema),
})
export type PlacementResult = z.infer<typeof placementResultSchema>

export const placeCheckSchema = z.object({
    allowed: z.boolean(),
    refusals: z.array(shiftsErrorBodySchema),
    warnings: z.array(shiftsWarningSchema),
})
export type PlaceCheck = z.infer<typeof placeCheckSchema>

// A shift in a draft week of the volunteer's own bars, with their answer.
export const wishItemSchema = z.object({
    shift_id: z.number().int(),
    group_id: z.number().int(),
    title: z.string(),
    starts_at: isoDateTime,
    ends_at: isoDateTime,
    answer: answerOrNull,
})
export type WishItem = z.infer<typeof wishItemSchema>

export const ownQualificationSchema = z.object({
    group_id: z.number().int(),
    place_kind: z.string(),
    status: z.string(),
    takes_trainees: z.boolean(),
})
export type OwnQualification = z.infer<typeof ownQualificationSchema>

export const shiftGroupsSchema = z.array(shiftGroupSchema)
export const freePlacesSchema = z.array(freePlaceSchema)
export const ownPlacementsSchema = z.array(ownPlacementSchema)
export const wishItemsSchema = z.array(wishItemSchema)
export const ownQualificationsSchema = z.array(ownQualificationSchema)

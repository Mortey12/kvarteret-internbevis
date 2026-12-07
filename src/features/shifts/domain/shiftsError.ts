import { shiftsErrorBodySchema } from "@/features/shifts/domain/shiftsSchemas"

export type ShiftsErrorKind =
    | "auth"
    | "forbidden"
    | "not-found"
    | "conflict"
    | "validation"
    | "server"
    | "network"
    | "unexpected"

export interface ShiftsApiError extends Error {
    kind: ShiftsErrorKind
    status?: number
    // Personal's code for what went wrong, e.g. "place_taken"; null when there is none.
    code: string | null
    data: Record<string, unknown>
    cause?: unknown
}

export const createShiftsApiError = (args: {
    kind: ShiftsErrorKind
    message: string
    status?: number
    code?: string | null
    data?: Record<string, unknown>
    cause?: unknown
}): ShiftsApiError => {
    const error = new Error(args.message) as ShiftsApiError
    error.kind = args.kind
    error.status = args.status
    error.code = args.code ?? null
    error.data = args.data ?? {}
    error.cause = args.cause
    return error
}

export const isShiftsApiError = (error: unknown): error is ShiftsApiError =>
    error instanceof Error && typeof (error as Partial<ShiftsApiError>).kind === "string"

const kindForStatus = (status: number): ShiftsErrorKind => {
    if (status === 401) return "auth"
    if (status === 403) return "forbidden"
    if (status === 404) return "not-found"
    if (status === 409) return "conflict"
    if (status === 422) return "validation"
    if (status >= 500) return "server"
    return "unexpected"
}

// Personal answers errors as { code, data } (app/api/v1/shifts_responses.py). Anything
// else, such as FastAPI's own 422 for a malformed request, keeps only the status.
export const toShiftsApiError = (status: number, body: unknown): ShiftsApiError => {
    const parsed = shiftsErrorBodySchema.safeParse(body)
    const code = parsed.success ? parsed.data.code : null
    return createShiftsApiError({
        kind: kindForStatus(status),
        message: code ? `Skiftlista: ${code} (${status})` : `Skiftlista: HTTP ${status}`,
        status,
        code,
        data: parsed.success ? parsed.data.data : {},
    })
}

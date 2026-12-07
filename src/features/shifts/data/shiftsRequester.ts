import type { z } from "zod"
import { appEnv } from "@/app/config/env"
import { createClientRequestId, emitOperationalDiagnostic } from "@/core/observability"
import { SESSION_STORAGE_KEYS, setSessionValue } from "@/core/storage/sessionStorage"
import {
    createShiftsApiError,
    isShiftsApiError,
    type ShiftsApiError,
    toShiftsApiError,
} from "@/features/shifts/domain/shiftsError"

export const RENEWED_TOKEN_HEADER = "x-mobile-card-session-token"

// Token access comes from the app's single mobile-card session (SessionProvider); this
// feature never holds credentials or refresh logic of its own.
export interface ShiftsSessionAccess {
    getSessionToken: () => Promise<string | null>
    // Resolves to the new session token, or null when the session cannot be renewed.
    renewSessionToken: () => Promise<string | null>
}

export interface ShiftsRequest<T> {
    method?: "GET" | "POST" | "PUT" | "DELETE"
    // Below /api/v1/mobile-card/shifts, e.g. "/placements".
    path: string
    query?: Record<string, string | undefined>
    body?: unknown
    // Parses the response body; null when the route answers 204 No Content.
    schema: z.ZodType<T> | null
}

export type ShiftsRequester = <T>(request: ShiftsRequest<T>) => Promise<T>

const shiftsUrl = (path: string, query?: Record<string, string | undefined>): string => {
    const base = appEnv.internkortBaseUrl.trim().replace(/\/+$/, "")
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query ?? {})) {
        if (value !== undefined) params.set(key, value)
    }
    const search = params.toString()
    return `${base}/shifts${path}${search ? `?${search}` : ""}`
}

const persistRenewedToken = async (response: Response, usedToken: string): Promise<void> => {
    const renewed = response.headers.get(RENEWED_TOKEN_HEADER)?.trim() ?? ""
    if (renewed.length === 0 || renewed === usedToken) return
    try {
        // Same slot the card refresh writes (authRepository.saveSessionToken).
        await setSessionValue(SESSION_STORAGE_KEYS.accessToken, renewed)
    } catch {
        void emitOperationalDiagnostic("session_token_persist_failed", {
            authErrorCode: "session_token_persist_failed",
        })
        // Keep the current session usable even if renewal persistence fails.
    }
}

const authFailure = (): ShiftsApiError =>
    createShiftsApiError({ kind: "auth", message: "Skiftlista: no session", status: 401 })

const networkFailure = (cause: unknown): ShiftsApiError =>
    createShiftsApiError({ kind: "network", message: "Skiftlista: network error", cause })

const readJson = async (response: Response): Promise<unknown> => {
    try {
        return await response.json()
    } catch {
        return null
    }
}

export const createShiftsRequester = (session: ShiftsSessionAccess): ShiftsRequester => {
    const send = async <T>(request: ShiftsRequest<T>, token: string): Promise<Response> => {
        try {
            const response = await fetch(shiftsUrl(request.path, request.query), {
                method: request.method ?? "GET",
                headers: {
                    Accept: "application/json",
                    Authorization: `Bearer ${token}`,
                    "X-Request-ID": createClientRequestId(),
                    ...(request.body === undefined ? {} : { "Content-Type": "application/json" }),
                },
                body: request.body === undefined ? undefined : JSON.stringify(request.body),
            })
            await persistRenewedToken(response, token)
            return response
        } catch (error) {
            throw isShiftsApiError(error) ? error : networkFailure(error)
        }
    }

    // The one parse every response crosses (rule 4 of FEATURE_FIRST_MVVM_LITE.md).
    const unwrap = async <T>(request: ShiftsRequest<T>, response: Response): Promise<T> => {
        if (!response.ok) throw toShiftsApiError(response.status, await readJson(response))
        if (request.schema === null) return undefined as T
        const parsed = request.schema.safeParse(await readJson(response))
        if (!parsed.success) {
            throw createShiftsApiError({
                kind: "unexpected",
                message: "Skiftlista: unexpected response",
                status: response.status,
                cause: parsed.error,
            })
        }
        return parsed.data
    }

    return async <T>(request: ShiftsRequest<T>): Promise<T> => {
        const token = await session.getSessionToken()
        if (!token) throw authFailure()

        const first = await send(request, token)
        if (first.status !== 401) return unwrap(request, first)

        // Only a 401 renews, and only once. A parallel request may already have renewed the
        // session: then the stored token differs from the one that failed, and is used as is.
        let retryToken: string | null
        try {
            const stored = await session.getSessionToken()
            retryToken = stored && stored !== token ? stored : await session.renewSessionToken()
        } catch (error) {
            throw networkFailure(error)
        }
        if (!retryToken) return unwrap(request, first)

        return unwrap(request, await send(request, retryToken))
    }
}

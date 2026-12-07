import type { Href } from "expo-router"

// A link that opened a screen the person must be signed in for, kept while they sign in
// and then opened once. Only in memory: a link from before the app was closed is not kept.
let pendingRoute: Href | null = null

export const setPendingRoute = (href: Href): void => {
    pendingRoute = href
}

export const consumePendingRoute = (): Href | null => {
    const value = pendingRoute
    pendingRoute = null
    return value
}

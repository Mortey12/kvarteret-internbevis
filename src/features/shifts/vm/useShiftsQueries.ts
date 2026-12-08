import { keepPreviousData, type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSession } from "@/app/providers/SessionProvider"
import type { ShiftsRepository } from "@/features/shifts/data/shiftsRepository"
import { isShiftsApiError } from "@/features/shifts/domain/shiftsError"
import type { FreePlace } from "@/features/shifts/domain/shiftsSchemas"
import { freePlacesWindow, osloDayKey } from "@/features/shifts/domain/shiftsView"
import { buildWishCalendarView, type WishCalendarView } from "@/features/shifts/domain/wishCalendar"
import { useShiftsRepository } from "@/features/shifts/vm/useShiftsRepository"

// Person-scoped keys, so another login never sees the previous person's cache.
export const shiftsKeys = {
    all: (userId: number | undefined) => ["shifts", userId] as const,
    groups: (userId: number | undefined) => [...shiftsKeys.all(userId), "groups"] as const,
    mine: (userId: number | undefined) => [...shiftsKeys.all(userId), "mine"] as const,
    open: (userId: number | undefined, days: number) =>
        [...shiftsKeys.all(userId), "open", days] as const,
    check: (userId: number | undefined, placeId: number) =>
        [...shiftsKeys.all(userId), "check", placeId] as const,
    wishMonth: (userId: number | undefined, month: string) =>
        [...shiftsKeys.all(userId), "wishes", month] as const,
    wishDefaultMonth: (userId: number | undefined) =>
        [...shiftsKeys.all(userId), "wishes-default"] as const,
    qualifications: (userId: number | undefined) =>
        [...shiftsKeys.all(userId), "qualifications"] as const,
}

// Business answers (403/404/409) and auth problems will not change on retry.
export const retryOnlyTransient = (failureCount: number, error: unknown): boolean =>
    failureCount < 1 && (!isShiftsApiError(error) || ["network", "server"].includes(error.kind))

const useShiftsQueryBase = () => {
    const { user } = useSession()
    return { userId: user?.id, enabled: Boolean(user), repository: useShiftsRepository() }
}

export const useShiftGroups = () => {
    const { userId, enabled, repository } = useShiftsQueryBase()
    return useQuery({
        queryKey: shiftsKeys.groups(userId),
        queryFn: () => repository.listGroups(),
        enabled,
        staleTime: 5 * 60_000,
        retry: retryOnlyTransient,
    })
}

export const usePlacements = () => {
    const { userId, enabled, repository } = useShiftsQueryBase()
    return useQuery({
        queryKey: shiftsKeys.mine(userId),
        queryFn: () => repository.listPlacements(),
        enabled,
        staleTime: 15_000,
        retry: retryOnlyTransient,
    })
}

export const useFreePlaces = (days: number) => {
    const { userId, enabled, repository } = useShiftsQueryBase()
    return useQuery({
        queryKey: shiftsKeys.open(userId, days),
        queryFn: () => {
            const { first, last } = freePlacesWindow(osloDayKey(new Date()), days)
            return repository.listFreePlaces(first, last)
        },
        // Widening the window keeps the shown list until the longer one arrives.
        placeholderData: keepPreviousData,
        enabled,
        staleTime: 15_000,
        retry: retryOnlyTransient,
    })
}

// Only for a place the volunteer may take: Personal checks places in the volunteer's own bars,
// and refuses the check elsewhere, where they can only ask for the shift.
export const usePlaceCheck = (placeId: number, wanted = true) => {
    const { userId, enabled, repository } = useShiftsQueryBase()
    return useQuery({
        queryKey: shiftsKeys.check(userId, placeId),
        queryFn: () => repository.checkPlace(placeId),
        enabled: enabled && wanted,
        staleTime: 0,
        retry: retryOnlyTransient,
    })
}

export const useQualifications = () => {
    const { userId, enabled, repository } = useShiftsQueryBase()
    return useQuery({
        queryKey: shiftsKeys.qualifications(userId),
        queryFn: () => repository.listQualifications(),
        enabled,
        staleTime: 60_000,
        retry: retryOnlyTransient,
    })
}

// One month of the wish calendar: the month's draft-week shifts, named by the volunteer's
// bars, with their own shifts marked. Bars and placements come from their own cached queries.
export const loadWishMonth = async (
    month: string,
    userId: number | undefined,
    repository: ShiftsRepository,
    queryClient: QueryClient,
): Promise<WishCalendarView> => {
    const [wishes, groups, placements] = await Promise.all([
        repository.listWishes(month),
        queryClient.fetchQuery({
            queryKey: shiftsKeys.groups(userId),
            queryFn: () => repository.listGroups(),
            staleTime: 5 * 60_000,
        }),
        queryClient.fetchQuery({
            queryKey: shiftsKeys.mine(userId),
            queryFn: () => repository.listPlacements(),
            staleTime: 15_000,
        }),
    ])
    const now = new Date()
    return buildWishCalendarView({
        month,
        today: osloDayKey(now),
        wishes,
        groups,
        placements,
        now,
    })
}

// A free place from any list already fetched, for the place screen. The list is where the
// volunteer came from, so it is in the cache; the place check gives the live answer.
export const useCachedFreePlace = (placeId: number): FreePlace | null => {
    const { user } = useSession()
    const queryClient = useQueryClient()
    const lists = queryClient.getQueriesData<FreePlace[]>({
        queryKey: [...shiftsKeys.all(user?.id), "open"],
    })
    for (const [, places] of lists) {
        const place = places?.find(item => item.place_id === placeId)
        if (place) return place
    }
    return null
}

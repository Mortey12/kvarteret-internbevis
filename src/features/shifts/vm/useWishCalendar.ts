import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useSession } from "@/app/providers/SessionProvider"
import { resolveDefaultMonth, type WishCalendarView } from "@/features/shifts/domain/wishCalendar"
import { retryOnlyTransient, shiftsKeys } from "@/features/shifts/vm/useShiftsQueries"
import { useShiftsRepository } from "@/features/shifts/vm/useShiftsRepository"

// The month view being shown. Until the person picks a month, the first month comes from
// resolveDefaultMonth; the views fetched on the way land in the cache, so nothing is
// fetched twice.
export const useWishCalendar = () => {
    const { user } = useSession()
    const repository = useShiftsRepository()
    const queryClient = useQueryClient()
    const [chosen, setChosen] = useState<string | null>(null)
    const userId = user?.id
    const enabled = Boolean(user)

    const remember = (view: WishCalendarView): void => {
        queryClient.setQueryData(shiftsKeys.wishMonth(userId, view.month), view)
    }

    const initial = useQuery({
        queryKey: shiftsKeys.wishDefaultMonth(userId),
        queryFn: async (): Promise<string> => {
            const current = await repository.getWishCalendar()
            remember(current)
            const fetched: Record<string, WishCalendarView> = {}
            let step = resolveDefaultMonth(current, fetched)
            while (step.kind === "probe") {
                try {
                    fetched[step.month] = await repository.getWishCalendar(step.month)
                } catch {
                    // A month that cannot be read is no reason to hide the current one.
                    return current.month
                }
                remember(fetched[step.month])
                step = resolveDefaultMonth(current, fetched)
            }
            return step.month
        },
        enabled: enabled && chosen === null,
        staleTime: 15_000,
        retry: retryOnlyTransient,
    })

    const month = chosen ?? initial.data ?? null
    const monthQuery = useQuery({
        queryKey: shiftsKeys.wishMonth(userId, month ?? ""),
        queryFn: () => repository.getWishCalendar(month ?? undefined),
        enabled: enabled && month !== null,
        staleTime: 15_000,
        retry: retryOnlyTransient,
    })

    const active = month === null ? initial : monthQuery
    return {
        view: monthQuery.data,
        isPending: active.isPending,
        error: active.isError && !monthQuery.data ? active.error : null,
        selectMonth: setChosen,
        refetch: () => (month === null ? initial.refetch() : monthQuery.refetch()),
    }
}

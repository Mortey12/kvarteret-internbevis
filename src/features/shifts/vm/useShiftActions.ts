import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useCallback, useState } from "react"
import { useSession } from "@/app/providers/SessionProvider"
import type { ShiftNotice } from "@/features/shifts/domain/shiftNotice"
import type { ShiftAction } from "@/features/shifts/vm/shiftActions"
import { shiftsKeys } from "@/features/shifts/vm/useShiftsQueries"
import { useShiftsRepository } from "@/features/shifts/vm/useShiftsRepository"

export type ShiftActionFeedback =
    | { kind: "success"; notice: ShiftNotice }
    | { kind: "error"; error: unknown }

export const useShiftActions = () => {
    const { user } = useSession()
    const repository = useShiftsRepository()
    const queryClient = useQueryClient()
    const [feedback, setFeedback] = useState<ShiftActionFeedback | null>(null)

    const mutation = useMutation({
        mutationFn: (action: ShiftAction) => action.run(repository),
        // Settled, not success: a 409 usually means the lists are out of date.
        onSettled: async (_result, _error, action) => {
            const base = shiftsKeys.all(user?.id)
            const areas: string[] = ["open", "mine", "check", ...(action.refresh ?? [])]
            await Promise.all(
                areas.map(area => queryClient.invalidateQueries({ queryKey: [...base, area] })),
            )
        },
    })

    const perform = useCallback(
        async (action: ShiftAction): Promise<boolean> => {
            setFeedback(null)
            try {
                await mutation.mutateAsync(action)
                setFeedback({ kind: "success", notice: action.notice })
                action.onSuccess?.()
                return true
            } catch (error) {
                setFeedback({ kind: "error", error })
                return false
            }
        },
        [mutation.mutateAsync],
    )

    return {
        perform,
        isBusy: mutation.isPending,
        feedback,
        clearFeedback: useCallback(() => setFeedback(null), []),
    }
}

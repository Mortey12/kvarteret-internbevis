import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useCallback, useState } from "react"
import { useSession } from "@/app/providers/SessionProvider"
import type { WishCalendarShift } from "@/core/api/kvarteret-personal"
import { buildAnswerBatch, type WishAnswer } from "@/features/shifts/domain/wishCalendar"
import type { ShiftActionFeedback } from "@/features/shifts/vm/useShiftActions"
import { shiftsKeys } from "@/features/shifts/vm/useShiftsQueries"
import { useShiftsRepository } from "@/features/shifts/vm/useShiftsRepository"

// Saves a batch of answers in one all-or-nothing request. No optimistic update: the
// response (the month view) replaces the cached month. A refusal keeps the server's text.
export const useSaveWishAnswers = () => {
    const { user } = useSession()
    const repository = useShiftsRepository()
    const queryClient = useQueryClient()
    const [feedback, setFeedback] = useState<ShiftActionFeedback | null>(null)

    const mutation = useMutation({
        mutationFn: (answers: Parameters<typeof repository.setWishAnswers>[0]) =>
            repository.setWishAnswers(answers),
        onSuccess: view =>
            queryClient.setQueryData(shiftsKeys.wishMonth(user?.id, view.month), view),
    })

    const save = useCallback(
        async (
            shifts: readonly WishCalendarShift[],
            answer: WishAnswer | null,
        ): Promise<boolean> => {
            const batch = buildAnswerBatch(shifts, answer)
            if (!batch) return false
            setFeedback(null)
            try {
                await mutation.mutateAsync(batch.answers)
                setFeedback({ kind: "success", message: null })
                return true
            } catch (error) {
                setFeedback({ kind: "error", error })
                return false
            }
        },
        [mutation.mutateAsync],
    )

    return {
        save,
        isSaving: mutation.isPending,
        feedback,
        clearFeedback: useCallback(() => setFeedback(null), []),
    }
}

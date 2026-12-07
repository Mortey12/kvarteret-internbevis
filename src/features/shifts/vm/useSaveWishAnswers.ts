import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useCallback, useState } from "react"
import { useSession } from "@/app/providers/SessionProvider"
import {
    buildAnswerBatch,
    type WishAnswer,
    type WishCalendarShift,
} from "@/features/shifts/domain/wishCalendar"
import type { ShiftActionFeedback } from "@/features/shifts/vm/useShiftActions"
import { shiftsKeys } from "@/features/shifts/vm/useShiftsQueries"
import { useShiftsRepository } from "@/features/shifts/vm/useShiftsRepository"

// Saves a batch of answers in one all-or-nothing request, then refetches the months.
// No optimistic update: a refusal leaves the calendar as the server has it.
export const useSaveWishAnswers = () => {
    const { user } = useSession()
    const repository = useShiftsRepository()
    const queryClient = useQueryClient()
    const [feedback, setFeedback] = useState<ShiftActionFeedback | null>(null)

    const mutation = useMutation({
        mutationFn: (answers: Parameters<typeof repository.setWishes>[0]) =>
            repository.setWishes(answers),
        onSettled: () =>
            queryClient.invalidateQueries({
                queryKey: [...shiftsKeys.all(user?.id), "wishes"],
            }),
    })

    const save = useCallback(
        async (shifts: readonly WishCalendarShift[], answer: WishAnswer): Promise<boolean> => {
            const batch = buildAnswerBatch(shifts, answer)
            if (!batch) return false
            setFeedback(null)
            try {
                await mutation.mutateAsync(batch.answers)
                setFeedback({ kind: "success", notice: "saved" })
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

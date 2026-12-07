import { useCallback, useMemo, useState } from "react"
import {
    ALL_SCOPE,
    affectedShifts,
    findScope,
    type GridCell,
    pruneSelection,
    type ScopeOption,
    toggleDay,
    toggleWeekday,
    type WishCalendarView,
    type WishDay,
} from "@/features/shifts/domain/wishCalendar"

// Which days are picked and which shifts the answer applies to. Days that stop being
// selectable (another month, a week that got published) drop out by themselves.
export const useWishSelection = (
    view: WishCalendarView,
    grid: readonly GridCell[],
    scopeOptions: readonly ScopeOption[],
) => {
    const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
    const [scopeKey, setScopeKey] = useState(ALL_SCOPE)
    const selected = useMemo(() => pruneSelection(grid, picked), [grid, picked])
    const scope = findScope(scopeOptions, scopeKey)
    const shifts = useMemo(() => affectedShifts(view, selected, scope), [view, selected, scope])

    return {
        selected,
        scope,
        shifts,
        toggleDay: useCallback(
            (day: WishDay) => setPicked(current => toggleDay(pruneSelection(grid, current), day)),
            [grid],
        ),
        toggleWeekday: useCallback(
            (index: number) =>
                setPicked(current => toggleWeekday(grid, pruneSelection(grid, current), index)),
            [grid],
        ),
        setScope: setScopeKey,
        clear: useCallback(() => setPicked(new Set()), []),
    }
}

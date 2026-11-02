import type React from "react"
import { View } from "react-native"
import type { GridCell, WishDay } from "@/features/shifts/domain/wishCalendar"
import { WishDayCell } from "@/features/shifts/ui/components/WishDayCell"

interface WishCalendarProps {
    grid: readonly GridCell[]
    selected: ReadonlySet<string>
    ringedShiftIds: ReadonlySet<number>
    labelFor: (day: WishDay) => string
    onDayPress: (day: WishDay) => void
}

const chunkWeeks = (grid: readonly GridCell[]): GridCell[][] => {
    const weeks: GridCell[][] = []
    for (let i = 0; i < grid.length; i += 7) {
        const week = grid.slice(i, i + 7)
        while (week.length < 7) week.push(null)
        weeks.push(week)
    }
    return weeks
}

export const WishCalendar = ({
    grid,
    selected,
    ringedShiftIds,
    labelFor,
    onDayPress,
}: WishCalendarProps): React.JSX.Element => (
    <View className="gap-1">
        {chunkWeeks(grid).map(week => (
            <View key={week.find(cell => cell)?.date ?? "empty"} className="flex-row gap-1">
                {week.map((cell, index) =>
                    cell ? (
                        <WishDayCell
                            key={cell.date}
                            day={cell}
                            label={labelFor(cell)}
                            selected={selected.has(cell.date)}
                            ringedShiftIds={ringedShiftIds}
                            onPress={onDayPress}
                        />
                    ) : (
                        // biome-ignore lint/suspicious/noArrayIndexKey: padding cells have no identity
                        <View key={`pad-${index}`} className="min-h-14 flex-1" />
                    ),
                )}
            </View>
        ))}
    </View>
)

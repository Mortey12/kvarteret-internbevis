import type React from "react"
import { View } from "react-native"
import { GRID_WEEK_ROWS, type GridCell, type WishDay } from "@/features/shifts/domain/wishCalendar"
import { WishDayCell } from "@/features/shifts/ui/components/WishDayCell"

interface WishCalendarProps {
    grid: readonly GridCell[]
    selected: ReadonlySet<string>
    ringedShiftIds: ReadonlySet<number>
    labelFor: (day: WishDay) => string
    onDayPress: (day: WishDay) => void
}

// Always six rows (the most a month needs), so nothing below the grid moves between months.
const chunkWeeks = (grid: readonly GridCell[]): { key: string; cells: GridCell[] }[] =>
    Array.from({ length: GRID_WEEK_ROWS }, (_, row) => {
        const cells = grid.slice(row * 7, row * 7 + 7)
        while (cells.length < 7) cells.push(null)
        return { key: `week-${row}`, cells }
    })

export const WishCalendar = ({
    grid,
    selected,
    ringedShiftIds,
    labelFor,
    onDayPress,
}: WishCalendarProps): React.JSX.Element => (
    <View className="gap-1">
        {chunkWeeks(grid).map(week => (
            <View key={week.key} testID="wish-week-row" className="flex-row gap-1">
                {week.cells.map((cell, index) =>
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
                        <View key={`pad-${index}`} className="h-12 flex-1" />
                    ),
                )}
            </View>
        ))}
    </View>
)

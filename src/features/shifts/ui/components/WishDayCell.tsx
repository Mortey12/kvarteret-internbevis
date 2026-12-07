import type React from "react"
import { Pressable, View } from "react-native"
import type { WishDay } from "@/features/shifts/domain/wishCalendar"
import { WishDot } from "@/features/shifts/ui/components/WishDot"
import { Text } from "@/shared/ui/Text"
import { cn } from "@/shared/utils/cn"

interface WishDayCellProps {
    day: WishDay
    label: string
    selected: boolean
    ringedShiftIds: ReadonlySet<number>
    onPress: (day: WishDay) => void
}

// 48 points tall (at least 44), fixed (the grid never changes height). Days without shifts are greyed and do nothing; dimmed days
// (published week, past) stay pressable so a tap can say why they cannot be changed.
export const WishDayCell = ({
    day,
    label,
    selected,
    ringedShiftIds,
    onPress,
}: WishDayCellProps): React.JSX.Element => {
    const content = (
        <>
            <Text className="text-sm">{day.dayNumber}</Text>
            <View className="h-1.5 justify-center">
                {day.hasOwnShift ? <View className="size-1.5 bg-text-primary" /> : null}
            </View>
            <View
                className="flex-row items-center gap-0.5"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                {day.dots.map(dot => (
                    <WishDot
                        key={dot.shiftId}
                        answer={dot.answer}
                        dimmed={dot.dimmed}
                        ringed={selected && ringedShiftIds.has(dot.shiftId)}
                    />
                ))}
            </View>
        </>
    )
    const box = "h-12 flex-1 items-center justify-center rounded-xl border-2 py-0.5"

    if (day.dots.length === 0) {
        return (
            <View
                accessible
                accessibilityLabel={label}
                className={cn(box, "border-transparent opacity-40")}
            >
                {content}
            </View>
        )
    }
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onPress(day)}
            className={cn(
                box,
                selected ? "border-text-primary bg-surface" : "border-transparent",
                !day.selectable && "opacity-60",
            )}
        >
            {content}
        </Pressable>
    )
}

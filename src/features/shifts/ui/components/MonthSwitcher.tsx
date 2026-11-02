import type React from "react"
import { Pressable, View } from "react-native"
import type { WishMonthOption } from "@/core/api/kvarteret-personal"
import { Text } from "@/shared/ui/Text"
import { cn } from "@/shared/utils/cn"

interface MonthSwitcherProps {
    months: readonly WishMonthOption[]
    current: string
    onChange: (month: string) => void
}

// Only the months the server offers; nothing else can be reached.
export const MonthSwitcher = ({
    months,
    current,
    onChange,
}: MonthSwitcherProps): React.JSX.Element | null =>
    months.length < 2 ? null : (
        <View className="flex-row flex-wrap gap-2">
            {months.map(option => {
                const selected = option.month === current
                return (
                    <Pressable
                        key={option.month}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => onChange(option.month)}
                        className={cn(
                            "min-h-11 justify-center rounded-full border px-4",
                            selected ? "border-tab-active bg-tab-active" : "border-border",
                        )}
                    >
                        <Text className={cn("text-sm", selected && "text-surface")}>
                            {option.label}
                        </Text>
                    </Pressable>
                )
            })}
        </View>
    )

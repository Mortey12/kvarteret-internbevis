import type React from "react"
import { useTranslation } from "react-i18next"
import { Pressable, View } from "react-native"
import type { WishMonthOption } from "@/core/api/kvarteret-personal"
import { neighbourMonths } from "@/features/shifts/domain/wishCalendar"
import { Text } from "@/shared/ui/Text"
import { cn } from "@/shared/utils/cn"

interface MonthSwitcherProps {
    months: readonly WishMonthOption[]
    current: string
    label: string
    onChange: (month: string) => void
}

interface StepButtonProps {
    glyph: string
    name: string
    target: string | null
    onChange: (month: string) => void
}

// At the end of the list the button is dimmed and does nothing, but stays pressable.
const StepButton = ({ glyph, name, target, onChange }: StepButtonProps): React.JSX.Element => (
    <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={{ disabled: target === null }}
        hitSlop={4}
        onPress={() => {
            if (target !== null) onChange(target)
        }}
        className={cn("size-11 items-center justify-center", target === null && "opacity-30")}
    >
        <Text className="text-2xl">{glyph}</Text>
    </Pressable>
)

// "‹ November 2026 ›": steps through the months the server offers, nothing else can be reached.
export const MonthSwitcher = ({
    months,
    current,
    label,
    onChange,
}: MonthSwitcherProps): React.JSX.Element => {
    const { t } = useTranslation()
    const { previous, next } = neighbourMonths(months, current)
    return (
        <View className="flex-row items-center justify-between">
            <StepButton
                glyph="‹"
                name={t("shiftsWishMonthPrevious")}
                target={previous}
                onChange={onChange}
            />
            <Text className="flex-1 text-center text-lg font-semibold">{label}</Text>
            <StepButton
                glyph="›"
                name={t("shiftsWishMonthNext")}
                target={next}
                onChange={onChange}
            />
        </View>
    )
}

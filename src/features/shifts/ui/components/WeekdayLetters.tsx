import type React from "react"
import { useTranslation } from "react-i18next"
import { Pressable, View } from "react-native"
import { formatWeekday } from "@/features/shifts/domain/wishCalendar"
import { Text } from "@/shared/ui/Text"

interface WeekdayLettersProps {
    locale: string
    onPick: (weekdayIndex: number) => void
}

// One letter per weekday (Monday first). A tap selects every selectable day of that
// weekday in the shown month; no standing rule is created.
export const WeekdayLetters = ({ locale, onPick }: WeekdayLettersProps): React.JSX.Element => {
    const { t } = useTranslation()
    return (
        <View className="flex-row gap-1">
            {[0, 1, 2, 3, 4, 5, 6].map(index => (
                <Pressable
                    key={index}
                    accessibilityRole="button"
                    accessibilityLabel={t("shiftsWishSelectWeekday", {
                        weekday: formatWeekday(index, locale, "long"),
                    })}
                    onPress={() => onPick(index)}
                    className="min-h-11 flex-1 items-center justify-center rounded-full border border-border"
                >
                    <Text className="text-xs">{formatWeekday(index, locale, "narrow")}</Text>
                </Pressable>
            ))}
        </View>
    )
}

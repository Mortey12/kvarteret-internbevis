import type React from "react"
import { useTranslation } from "react-i18next"
import { Pressable, View } from "react-native"
import type { WishAnswer } from "@/features/shifts/domain/wishCalendar"
import { Text } from "@/shared/ui/Text"
import { cn } from "@/shared/utils/cn"

interface AnswerBarProps {
    dayCount: number
    // False while a save is running or no shift is affected.
    disabled: boolean
    onAnswer: (answer: WishAnswer | null) => void
}

const ROWS: readonly (readonly { answer: WishAnswer | null; key: string }[])[] = [
    [
        { answer: "vil", key: "shiftsWishVil" },
        { answer: "kan", key: "shiftsWishKan" },
    ],
    [
        { answer: "nei", key: "shiftsWishNei" },
        { answer: null, key: "shiftsWishClear" },
    ],
]

// The count line and the four answer buttons in a 2 by 2 grid, each button at least 44 points high.
export const AnswerBar = ({ dayCount, disabled, onAnswer }: AnswerBarProps): React.JSX.Element => {
    const { t } = useTranslation()
    return (
        <View className="gap-2">
            <Text className="text-sm text-text-secondary" accessibilityLiveRegion="polite">
                {t("shiftsWishDaysSelected", { count: dayCount })}
            </Text>
            {ROWS.map(row => (
                <View key={row[0].key} className="flex-row gap-2">
                    {row.map(button => (
                        <Pressable
                            key={button.key}
                            accessibilityRole="button"
                            accessibilityState={{ disabled }}
                            disabled={disabled}
                            onPress={() => onAnswer(button.answer)}
                            className={cn(
                                "min-h-11 flex-1 items-center justify-center rounded-full border border-border px-3",
                                disabled && "opacity-50",
                            )}
                        >
                            <Text className="text-sm">{t(button.key)}</Text>
                        </Pressable>
                    ))}
                </View>
            ))}
        </View>
    )
}

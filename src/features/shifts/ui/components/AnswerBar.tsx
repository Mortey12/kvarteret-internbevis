import type React from "react"
import { useTranslation } from "react-i18next"
import { Pressable, View } from "react-native"
import type { WishAnswer } from "@/features/shifts/domain/wishCalendar"
import { Text } from "@/shared/ui/Text"
import { cn } from "@/shared/utils/cn"

interface AnswerBarProps {
    dayCount: number
    // False while nothing is selected or a save is running.
    disabled: boolean
    onAnswer: (answer: WishAnswer | null) => void
}

const BUTTONS: readonly { answer: WishAnswer | null; key: string }[] = [
    { answer: "vil", key: "shiftsWishVil" },
    { answer: "kan", key: "shiftsWishKan" },
    { answer: "nei", key: "shiftsWishNei" },
    { answer: null, key: "shiftsWishClear" },
]

export const AnswerBar = ({ dayCount, disabled, onAnswer }: AnswerBarProps): React.JSX.Element => {
    const { t } = useTranslation()
    return (
        <View className="gap-2">
            <Text className="text-sm text-text-secondary" accessibilityLiveRegion="polite">
                {t("shiftsWishDaysSelected", { count: dayCount })}
            </Text>
            <View className="flex-row flex-wrap gap-2">
                {BUTTONS.map(button => (
                    <Pressable
                        key={button.key}
                        accessibilityRole="button"
                        accessibilityState={{ disabled }}
                        disabled={disabled}
                        onPress={() => onAnswer(button.answer)}
                        className={cn(
                            "min-h-11 justify-center rounded-full border border-border px-4",
                            disabled && "opacity-50",
                        )}
                    >
                        <Text className="text-sm">{t(button.key)}</Text>
                    </Pressable>
                ))}
            </View>
        </View>
    )
}

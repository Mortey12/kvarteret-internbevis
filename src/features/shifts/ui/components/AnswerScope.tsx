import type React from "react"
import { useTranslation } from "react-i18next"
import { Pressable, ScrollView, View } from "react-native"
import { ALL_SCOPE, type ScopeOption } from "@/features/shifts/domain/wishCalendar"
import { Text } from "@/shared/ui/Text"
import { cn } from "@/shared/utils/cn"

interface AnswerScopeProps {
    options: readonly ScopeOption[]
    selectedKey: string
    onChange: (key: string) => void
}

// "Svaret gjelder": all shifts, or one bar and place in the day ("2. skift"). One line of a
// fixed height; if the options do not fit the width the line scrolls sideways. The caller
// hides this when there is nothing to choose.
export const AnswerScope = ({
    options,
    selectedKey,
    onChange,
}: AnswerScopeProps): React.JSX.Element => {
    const { t } = useTranslation()
    const entries = [{ key: ALL_SCOPE, label: t("shiftsWishScopeAll") }, ...options]
    return (
        <View className="gap-2">
            <Text className="text-sm text-text-secondary">{t("shiftsWishScope")}</Text>
            <ScrollView
                testID="wish-scope-row"
                horizontal
                showsHorizontalScrollIndicator={false}
                className="h-11 grow-0"
                contentContainerClassName="flex-row items-center gap-2"
            >
                {entries.map(entry => {
                    const selected = entry.key === selectedKey
                    return (
                        <Pressable
                            key={entry.key}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => onChange(entry.key)}
                            className={cn(
                                "h-11 justify-center rounded-full border px-4",
                                selected ? "border-tab-active bg-tab-active" : "border-border",
                            )}
                        >
                            <Text
                                numberOfLines={1}
                                className={cn("text-sm", selected && "text-surface")}
                            >
                                {entry.label}
                            </Text>
                        </Pressable>
                    )
                })}
            </ScrollView>
        </View>
    )
}

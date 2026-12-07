import type React from "react"
import { useTranslation } from "react-i18next"
import { View } from "react-native"
import { WishDot } from "@/features/shifts/ui/components/WishDot"
import { Text } from "@/shared/ui/Text"

const ENTRIES = [
    { answer: "want", key: "shiftsLegendVil" },
    { answer: "can", key: "shiftsLegendKan" },
    { answer: "cannot", key: "shiftsLegendNei" },
    { answer: null, key: "shiftsLegendNone" },
] as const

export const WishLegend = (): React.JSX.Element => {
    const { t } = useTranslation()
    return (
        <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
            {ENTRIES.map(entry => (
                <View key={entry.key} className="flex-row items-center gap-1">
                    <WishDot answer={entry.answer} />
                    <Text className="text-xs text-text-secondary">{t(entry.key)}</Text>
                </View>
            ))}
            <View className="flex-row items-center gap-1">
                <View className="h-3.5 w-4 rounded-md border-2 border-tab-active" />
                <Text className="text-xs text-text-secondary">{t("shiftsLegendOwn")}</Text>
            </View>
            <View className="flex-row items-center gap-1">
                <WishDot answer={null} ringed />
                <Text className="text-xs text-text-secondary">{t("shiftsLegendRing")}</Text>
            </View>
        </View>
    )
}

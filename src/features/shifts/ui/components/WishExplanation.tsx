import type React from "react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Pressable, View } from "react-native"
import { WishLegend } from "@/features/shifts/ui/components/WishLegend"
import { Text } from "@/shared/ui/Text"

// "Forklaring": one collapsed row at the bottom of the scrolling content. Collapsed by default;
// a press shows the hint and the legend.
export const WishExplanation = (): React.JSX.Element => {
    const { t } = useTranslation()
    const [open, setOpen] = useState(false)
    return (
        <View className="gap-2">
            <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => setOpen(value => !value)}
                className="min-h-11 flex-row items-center justify-between"
            >
                <Text className="text-sm font-medium">{t("shiftsWishExplanation")}</Text>
                <Text className="text-sm text-text-secondary">{open ? "−" : "+"}</Text>
            </Pressable>
            {open ? (
                <>
                    <Text className="text-sm text-text-secondary">{t("shiftsWishHint")}</Text>
                    <WishLegend />
                </>
            ) : null}
        </View>
    )
}

import type React from "react"
import { View } from "react-native"
import {
    getRequirementStyle,
    type RequirementState,
} from "@/features/shifts/ui/components/requirementStyle"
import { Text } from "@/shared/ui/Text"

interface RequirementRowProps {
    state: RequirementState
    text: string
}

export const RequirementRow = ({ state, text }: RequirementRowProps): React.JSX.Element => {
    const style = getRequirementStyle(state)
    return (
        <View className="flex-row items-start gap-2">
            <Text className={`w-4 text-sm font-semibold ${style.textClass}`}>{style.icon}</Text>
            <Text className={`flex-1 text-sm ${style.textClass}`}>{text}</Text>
        </View>
    )
}

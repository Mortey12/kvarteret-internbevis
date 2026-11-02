import type React from "react"
import { View } from "react-native"
import { getWishDotClass } from "@/features/shifts/ui/components/wishDotStyle"
import { cn } from "@/shared/utils/cn"

interface WishDotProps {
    answer: string | null
    dimmed?: boolean
    // The answer about to be saved will change this dot: a dark ring around it.
    ringed?: boolean
}

// Decorative: the day's accessibility label carries the answer as text.
export const WishDot = ({
    answer,
    dimmed = false,
    ringed = false,
}: WishDotProps): React.JSX.Element => (
    <View
        testID={ringed ? "wish-dot-ringed" : "wish-dot"}
        className={cn(
            "rounded-full border-2 p-px",
            ringed ? "border-text-primary" : "border-transparent",
        )}
    >
        <View
            className={cn(
                "size-2.5 rounded-full border",
                getWishDotClass(answer),
                dimmed && "opacity-50",
            )}
        />
    </View>
)

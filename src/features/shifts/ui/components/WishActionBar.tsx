import type React from "react"
import type { WishAnswer } from "@/features/shifts/domain/wishCalendar"
import { AnswerBar } from "@/features/shifts/ui/components/AnswerBar"
import { SafeAreaView } from "@/shared/ui/interop"

interface WishActionBarProps {
    dayCount: number
    disabled: boolean
    onAnswer: (answer: WishAnswer | null) => void
    // The refusal text from the server, shown inside the bar.
    children?: React.ReactNode
}

// Sits below the scrolling calendar, above the tab bar, only while a day is selected. It is a
// sibling of the ScrollView in a flex column (not an overlay), so it cannot cover the calendar
// or the tab bar. SafeAreaView is a deliberate exception to "automatic insets": this is the one
// non-scrolling element at the bottom edge, so it takes the bottom inset itself.
export const WishActionBar = ({
    dayCount,
    disabled,
    onAnswer,
    children,
}: WishActionBarProps): React.JSX.Element => (
    <SafeAreaView
        edges={["bottom"]}
        testID="wish-action-bar"
        className="gap-2 border-t border-border bg-background px-4 pt-3 pb-2"
    >
        {children}
        <AnswerBar dayCount={dayCount} disabled={disabled} onAnswer={onAnswer} />
    </SafeAreaView>
)

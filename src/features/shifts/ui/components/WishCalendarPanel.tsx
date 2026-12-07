import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { RefreshControl, ScrollView, View } from "react-native"
import {
    affectedShiftIds,
    buildMonthGrid,
    buildScopeOptions,
    describeDay,
    formatMonthName,
    hasScopeChoice,
    hasSelectableDay,
    type WishAnswer,
    type WishCalendarView,
    type WishDay,
} from "@/features/shifts/domain/wishCalendar"
import { AnswerScope } from "@/features/shifts/ui/components/AnswerScope"
import { MonthSwitcher } from "@/features/shifts/ui/components/MonthSwitcher"
import { ShiftActionBanner } from "@/features/shifts/ui/components/ShiftActionBanner"
import { describeShiftsError } from "@/features/shifts/ui/components/ShiftsErrorText"
import { ShiftsStateMessage } from "@/features/shifts/ui/components/ShiftsStateMessage"
import { WeekdayLetters } from "@/features/shifts/ui/components/WeekdayLetters"
import { WishActionBar } from "@/features/shifts/ui/components/WishActionBar"
import { WishCalendar } from "@/features/shifts/ui/components/WishCalendar"
import { WishExplanation } from "@/features/shifts/ui/components/WishExplanation"
import { useSaveWishAnswers } from "@/features/shifts/vm/useSaveWishAnswers"
import { useWishCalendar } from "@/features/shifts/vm/useWishCalendar"
import { useWishSelection } from "@/features/shifts/vm/useWishSelection"
import { useThemeRuntimeColors } from "@/shared/theme/use-theme-runtime-colors"
import { Text } from "@/shared/ui/Text"

// "desember 2026" / "December 2026".
const formatMonthLabel = (month: string, locale: string): string => {
    const name = formatMonthName(month, locale)
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`
}

// The month view itself.
const WishMonth = ({
    view,
    onSelectMonth,
    refreshControl,
}: {
    view: WishCalendarView
    onSelectMonth: (month: string) => void
    refreshControl: React.ReactElement<React.ComponentProps<typeof RefreshControl>>
}): React.JSX.Element => {
    const { t, i18n } = useTranslation()
    const locale = i18n.language === "en" ? "en-GB" : "nb-NO"
    const grid = useMemo(() => buildMonthGrid(view), [view])
    const scopeOptions = useMemo(
        () =>
            buildScopeOptions(view.shifts, {
                position: n => t("shiftsWishPosition", { n }),
                barPosition: (bar, n) => t("shiftsWishBarPosition", { bar, n }),
            }),
        [view.shifts, t],
    )
    const selection = useWishSelection(view, grid, scopeOptions)
    const { save, isSaving, feedback, clearFeedback } = useSaveWishAnswers()
    const [notice, setNotice] = useState<string | null>(null)
    const ringed = useMemo(
        () => affectedShiftIds(view, selection.selected, selection.scope),
        [view, selection.selected, selection.scope],
    )
    // Old feedback and notices belong to the previous selection.
    // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the selection changes
    useEffect(() => {
        clearFeedback()
        setNotice(null)
    }, [selection.selected, selection.scope, view.month])

    const words = useMemo(
        () => ({
            monthName: formatMonthName(view.month, locale),
            answers: {
                want: t("shiftsLegendVil"),
                can: t("shiftsLegendKan"),
                cannot: t("shiftsLegendNei"),
                none: t("shiftsLegendNone"),
            },
            noShifts: t("shiftsWishNoShifts"),
            published: t("shiftsWishDayPublished"),
            past: t("shiftsWishPast"),
            ownShift: t("shiftsWishOwn"),
        }),
        [t, locale, view.month],
    )

    const onDayPress = (day: WishDay): void => {
        if (day.selectable) {
            selection.toggleDay(day)
        } else {
            setNotice(day.blockedReason === "published" ? t("shiftsWishPublished") : null)
        }
    }
    const onAnswer = async (answer: WishAnswer): Promise<void> => {
        if (await save(selection.shifts, answer)) selection.clear()
    }

    return (
        <View className="flex-1">
            <ScrollView
                className="flex-1"
                contentInsetAdjustmentBehavior="automatic"
                contentContainerClassName="gap-4 px-4 pb-36 pt-2.5"
                refreshControl={refreshControl}
            >
                <MonthSwitcher
                    months={view.months}
                    current={view.month}
                    label={formatMonthLabel(view.month, locale)}
                    onChange={onSelectMonth}
                />
                {hasScopeChoice(scopeOptions) ? (
                    <AnswerScope
                        options={scopeOptions}
                        selectedKey={selection.scope?.key ?? "all"}
                        onChange={selection.setScope}
                    />
                ) : null}
                <WeekdayLetters locale={locale} onPick={selection.toggleWeekday} />
                <WishCalendar
                    grid={grid}
                    selected={selection.selected}
                    ringedShiftIds={ringed}
                    labelFor={day => describeDay(day, words)}
                    onDayPress={onDayPress}
                />
                {hasSelectableDay(grid) ? null : (
                    <Text className="text-sm text-text-secondary">
                        {t("shiftsWishMonthReadOnly")}
                    </Text>
                )}
                {notice ? (
                    <Text className="text-sm text-state-warning" accessibilityLiveRegion="polite">
                        {notice}
                    </Text>
                ) : null}
                <WishExplanation />
            </ScrollView>
            {selection.selected.size > 0 ? (
                <WishActionBar
                    dayCount={selection.selected.size}
                    disabled={isSaving || selection.shifts.length === 0}
                    onAnswer={answer => void onAnswer(answer)}
                >
                    <ShiftActionBanner feedback={feedback} />
                </WishActionBar>
            ) : null}
        </View>
    )
}

export const WishCalendarPanel = (): React.JSX.Element => {
    const { t } = useTranslation()
    const { textPrimary } = useThemeRuntimeColors()
    const { view, isPending, error, selectMonth, refetch } = useWishCalendar()
    const [pulling, setPulling] = useState(false)

    const onRefresh = async (): Promise<void> => {
        setPulling(true)
        try {
            await refetch()
        } finally {
            setPulling(false)
        }
    }

    const refreshControl = (
        <RefreshControl
            refreshing={pulling}
            onRefresh={() => void onRefresh()}
            tintColor={textPrimary}
        />
    )

    if (view) {
        return <WishMonth view={view} onSelectMonth={selectMonth} refreshControl={refreshControl} />
    }
    return (
        <ScrollView
            className="flex-1"
            contentInsetAdjustmentBehavior="automatic"
            contentContainerClassName="gap-4 px-4 pb-36 pt-2.5"
            refreshControl={refreshControl}
        >
            {isPending ? (
                <ShiftsStateMessage kind="loading" />
            ) : (
                <ShiftsStateMessage
                    kind="error"
                    message={describeShiftsError(error, t)}
                    onRetry={() => void refetch()}
                />
            )}
        </ScrollView>
    )
}

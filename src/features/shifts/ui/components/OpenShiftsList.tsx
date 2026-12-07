import { useRouter } from "expo-router"
import type React from "react"
import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Pressable, RefreshControl, ScrollView, View } from "react-native"
import type { ShiftNotice } from "@/features/shifts/domain/shiftNotice"
import type { FreePlace } from "@/features/shifts/domain/shiftsSchemas"
import {
    type DayLink,
    formatDayLabel,
    formatTimeRange,
    groupByDay,
    nextOpenDays,
    OPEN_DAYS_DEFAULT,
    OPEN_DAYS_MAX,
    openDaysFor,
    osloDayKey,
} from "@/features/shifts/domain/shiftsView"
import { ShiftActionBanner } from "@/features/shifts/ui/components/ShiftActionBanner"
import {
    describeRefusal,
    describeShiftsError,
    placeKindLabel,
} from "@/features/shifts/ui/components/ShiftsErrorText"
import { ShiftsStateMessage } from "@/features/shifts/ui/components/ShiftsStateMessage"
import { useFreePlaces } from "@/features/shifts/vm/useShiftsQueries"
import { useThemeRuntimeColors } from "@/shared/theme/use-theme-runtime-colors"
import { Button } from "@/shared/ui/Button"
import { Card } from "@/shared/ui/Card"
import { Text } from "@/shared/ui/Text"

// One line on what the volunteer can do with the place.
const usePlaceStatus = (place: FreePlace): { text: string; className: string } => {
    const { t } = useTranslation()
    if (place.requested) return { text: t("shiftsRequested"), className: "text-state-info" }
    if (place.action === "take")
        return { text: t("shiftsCanTake"), className: "text-state-success" }
    if (place.action === "request") {
        return { text: t("shiftsCanRequest"), className: "text-state-info" }
    }
    const first = place.refusals[0]
    return {
        text: first ? describeRefusal(first, t) : t("shiftsCodeUnknown"),
        className: "text-text-muted",
    }
}

const FreePlaceCard = ({ place }: { place: FreePlace }): React.JSX.Element => {
    const { t } = useTranslation()
    const router = useRouter()
    const status = usePlaceStatus(place)
    const kind = placeKindLabel(place.place_kind, t)
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${place.title}, ${kind}. ${status.text}`}
            onPress={() =>
                router.push({
                    pathname: "/shift/[placeId]",
                    params: { placeId: String(place.place_id) },
                })
            }
        >
            <Card variant="elevated" className="gap-1.5 p-4">
                <View className="flex-row items-baseline justify-between gap-3">
                    <Text className="flex-1 text-base font-semibold">{place.title}</Text>
                    <Text className="text-sm text-text-secondary">
                        {formatTimeRange(place.starts_at, place.ends_at)}
                    </Text>
                </View>
                <Text className="text-sm text-text-secondary">
                    {t("shiftsFreePlaces", { venue: place.venue, kind, count: place.free })}
                </Text>
                <Text className={`text-sm ${status.className}`}>{status.text}</Text>
            </Card>
        </Pressable>
    )
}

interface OpenShiftsListProps {
    // Shown at the top, for example after asking for a shift.
    notice?: ShiftNotice | null
    // From a leader's link: only that bar's free places on that day.
    dayLink?: (DayLink & { barName?: string }) | null
    onShowAll?: () => void
}

export const OpenShiftsList = ({
    notice = null,
    dayLink = null,
    onShowAll,
}: OpenShiftsListProps): React.JSX.Element => {
    const { t, i18n } = useTranslation()
    const { textPrimary } = useThemeRuntimeColors()
    const [chosenDays, setDays] = useState(OPEN_DAYS_DEFAULT)
    const days = dayLink
        ? Math.max(chosenDays, openDaysFor(osloDayKey(new Date()), dayLink.day))
        : chosenDays
    const query = useFreePlaces(days)
    const [pulling, setPulling] = useState(false)
    const groups = useMemo(() => {
        const places = query.data ?? []
        return groupByDay(
            dayLink
                ? places.filter(
                      p =>
                          p.group_id === dayLink.groupId && osloDayKey(p.starts_at) === dayLink.day,
                  )
                : places,
        )
    }, [query.data, dayLink])

    const onRefresh = async (): Promise<void> => {
        setPulling(true)
        try {
            await query.refetch()
        } finally {
            setPulling(false)
        }
    }

    return (
        <ScrollView
            className="flex-1"
            contentInsetAdjustmentBehavior="automatic"
            contentContainerClassName="gap-4 px-4 pb-36 pt-2.5"
            refreshControl={
                <RefreshControl
                    refreshing={pulling}
                    onRefresh={() => void onRefresh()}
                    tintColor={textPrimary}
                />
            }
        >
            <ShiftActionBanner feedback={notice ? { kind: "success", notice } : null} />
            {dayLink ? (
                <Text className="text-base font-semibold">
                    {dayLink.barName
                        ? t("shiftsDayLinkInBar", {
                              bar: dayLink.barName,
                              day: formatDayLabel(dayLink.day, i18n.language),
                          })
                        : t("shiftsDayLink", {
                              day: formatDayLabel(dayLink.day, i18n.language),
                          })}
                </Text>
            ) : (
                <Text className="text-sm text-text-secondary">{t("shiftsOpenHint")}</Text>
            )}
            {query.isPending ? (
                <ShiftsStateMessage kind="loading" />
            ) : query.isError && !query.data ? (
                <ShiftsStateMessage
                    kind="error"
                    message={describeShiftsError(query.error, t)}
                    onRetry={() => void query.refetch()}
                />
            ) : groups.length === 0 ? (
                <ShiftsStateMessage
                    kind="empty"
                    message={t(dayLink ? "shiftsDayLinkEmpty" : "shiftsOpenEmpty")}
                />
            ) : (
                groups.map(group => (
                    <View key={group.day} className="gap-2">
                        <Text className="text-sm font-semibold text-text-secondary">
                            {formatDayLabel(group.day, i18n.language)}
                        </Text>
                        {group.items.map(place => (
                            <FreePlaceCard key={place.place_id} place={place} />
                        ))}
                    </View>
                ))
            )}
            {dayLink ? (
                // Where "Vis flere datoer" usually is: the way on from the linked day.
                <Button variant="secondary" onPress={onShowAll}>
                    <Text>{t("shiftsShowAllOpen")}</Text>
                </Button>
            ) : days < OPEN_DAYS_MAX && !query.isPending ? (
                <Button
                    variant="secondary"
                    disabled={query.isFetching}
                    onPress={() => setDays(nextOpenDays(days))}
                >
                    <Text>{t("shiftsShowMoreDates")}</Text>
                </Button>
            ) : null}
        </ScrollView>
    )
}

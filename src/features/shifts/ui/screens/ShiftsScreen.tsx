import type React from "react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Pressable, View } from "react-native"
import { isShiftNotice } from "@/features/shifts/domain/shiftNotice"
import {
    type DayLink,
    isShiftTabId,
    isUpcoming,
    parseDayLink,
    SHIFT_TABS,
    type ShiftTabId,
    withTabCount,
} from "@/features/shifts/domain/shiftsView"
import { MyShiftsList } from "@/features/shifts/ui/components/MyShiftsList"
import { OpenShiftsList } from "@/features/shifts/ui/components/OpenShiftsList"
import { describeShiftsError } from "@/features/shifts/ui/components/ShiftsErrorText"
import { ShiftsStateMessage } from "@/features/shifts/ui/components/ShiftsStateMessage"
import { WishCalendarPanel } from "@/features/shifts/ui/components/WishCalendarPanel"
import { usePlacements, useShiftGroups } from "@/features/shifts/vm/useShiftsQueries"
import { DashboardShellLayout } from "@/shared/ui/DashboardShellLayout"
import { Text } from "@/shared/ui/Text"
import { cn } from "@/shared/utils/cn"

const TAB_LABEL_KEYS: Record<ShiftTabId, string> = {
    mine: "shiftsTabMine",
    open: "shiftsTabOpen",
    wishes: "shiftsTabWishes",
}

interface ShiftsScreenProps {
    // Tab to switch to, for example "mine" after taking a place. Followed whenever it
    // changes, since the tab screen stays mounted between visits.
    requestedTab?: string | null
    // From the route's params, so only a notice the app knows is shown.
    notice?: string | null
    // A leader's link to one bar's free places on one day, as given in the link.
    requestedBar?: string | null
    requestedDay?: string | null
}

export const ShiftsScreen = ({
    requestedTab = null,
    notice = null,
    requestedBar = null,
    requestedDay = null,
}: ShiftsScreenProps): React.JSX.Element => {
    const { t } = useTranslation()
    const known = isShiftNotice(notice) ? notice : null
    const groups = useShiftGroups()
    const [selected, setSelected] = useState<ShiftTabId>(
        isShiftTabId(requestedTab) ? requestedTab : "wishes",
    )
    useEffect(() => {
        if (isShiftTabId(requestedTab)) setSelected(requestedTab)
    }, [requestedTab])
    const [dayLink, setDayLink] = useState<DayLink | null>(() =>
        parseDayLink(requestedBar, requestedDay),
    )
    useEffect(() => {
        const link = parseDayLink(requestedBar, requestedDay)
        if (link) setDayLink(link)
    }, [requestedBar, requestedDay])
    // Shared with the Mine tab, so the count costs no extra request.
    const placements = usePlacements()
    const upcoming = placements.data?.filter(item => isUpcoming(item, new Date())).length

    if (groups.isPending) {
        return (
            <DashboardShellLayout>
                <ShiftsStateMessage kind="loading" />
            </DashboardShellLayout>
        )
    }

    if (groups.isError) {
        return (
            <DashboardShellLayout>
                <ShiftsStateMessage
                    kind="error"
                    message={describeShiftsError(groups.error, t)}
                    onRetry={() => void groups.refetch()}
                />
            </DashboardShellLayout>
        )
    }

    if (groups.data.length === 0) {
        // In no bar that uses Skiftlista: an ordinary state, not an error.
        return (
            <DashboardShellLayout>
                <ShiftsStateMessage kind="unavailable" message={t("shiftsNotAvailable")} />
            </DashboardShellLayout>
        )
    }

    return (
        <DashboardShellLayout>
            <View className="flex-row gap-2 px-4 pb-2 pt-2.5">
                {SHIFT_TABS.map(tab => {
                    const active = tab === selected
                    const label = t(TAB_LABEL_KEYS[tab])
                    return (
                        <Pressable
                            key={tab}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: active }}
                            onPress={() => setSelected(tab)}
                            className={cn(
                                "rounded-full border px-4 py-2",
                                active ? "border-tab-active bg-tab-active" : "border-border",
                            )}
                        >
                            <Text className={cn("text-sm font-medium", active && "text-surface")}>
                                {tab === "mine" ? withTabCount(label, upcoming) : label}
                            </Text>
                        </Pressable>
                    )
                })}
            </View>
            {selected === "open" ? (
                <OpenShiftsList
                    notice={known}
                    dayLink={
                        dayLink && {
                            ...dayLink,
                            barName: groups.data?.find(g => g.group_id === dayLink.groupId)?.name,
                        }
                    }
                    onShowAll={() => setDayLink(null)}
                />
            ) : selected === "wishes" ? (
                <WishCalendarPanel />
            ) : (
                <MyShiftsList notice={known} />
            )}
        </DashboardShellLayout>
    )
}

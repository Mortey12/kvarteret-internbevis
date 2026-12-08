import type React from "react"
import { useTranslation } from "react-i18next"
import { ScrollView, View } from "react-native"
import type { ShiftNotice } from "@/features/shifts/domain/shiftNotice"
import { formatDayLabel, formatTimeRange, osloDayKey } from "@/features/shifts/domain/shiftsView"
import { RequirementRow } from "@/features/shifts/ui/components/RequirementRow"
import { ShiftActionBanner } from "@/features/shifts/ui/components/ShiftActionBanner"
import {
    describeRefusal,
    describeShiftsError,
    describeWarning,
    placeKindLabel,
} from "@/features/shifts/ui/components/ShiftsErrorText"
import { ShiftsStateMessage } from "@/features/shifts/ui/components/ShiftsStateMessage"
import { type ShiftAction, shiftActions } from "@/features/shifts/vm/shiftActions"
import { useShiftActions } from "@/features/shifts/vm/useShiftActions"
import { useCachedFreePlace, usePlaceCheck } from "@/features/shifts/vm/useShiftsQueries"
import { Button } from "@/shared/ui/Button"
import { Card } from "@/shared/ui/Card"
import { DashboardShellLayout } from "@/shared/ui/DashboardShellLayout"
import { Text } from "@/shared/ui/Text"

interface PlaceDetailScreenProps {
    placeId: number
    // Called once the place is taken or the request is sent or withdrawn.
    onDone: (notice: ShiftNotice) => void
}

export const PlaceDetailScreen = ({
    placeId,
    onDone,
}: PlaceDetailScreenProps): React.JSX.Element => {
    const { t, i18n } = useTranslation()
    const place = useCachedFreePlace(placeId)
    const check = usePlaceCheck(placeId, place?.action === "take")
    const { perform, isBusy, feedback } = useShiftActions()

    if (!place) {
        return (
            <DashboardShellLayout>
                <ShiftsStateMessage kind="unavailable" message={t("shiftsPlaceGone")} />
            </DashboardShellLayout>
        )
    }

    const run = (action: ShiftAction): void => {
        void perform({ ...action, onSuccess: () => onDone(action.notice) })
    }
    const refusals = check.data?.refusals ?? place.refusals
    const warnings = (check.data?.warnings ?? [])
        .map(warning => describeWarning(warning, t))
        .filter((text): text is string => text !== null)

    return (
        <DashboardShellLayout>
            <ScrollView
                className="flex-1"
                contentInsetAdjustmentBehavior="automatic"
                contentContainerClassName="gap-4 px-4 pb-36 pt-2.5"
            >
                <ShiftActionBanner feedback={feedback} />
                <Card variant="elevated" className="gap-2 p-4">
                    <Text className="text-base font-semibold">{place.title}</Text>
                    <Text className="text-sm text-text-secondary">
                        {formatDayLabel(osloDayKey(place.starts_at), i18n.language)} ·{" "}
                        {formatTimeRange(place.starts_at, place.ends_at)}
                    </Text>
                    <Text className="text-sm text-text-secondary">
                        {place.venue} · {placeKindLabel(place.place_kind, t)}
                    </Text>
                </Card>

                {check.isError ? (
                    <Text className="text-sm text-state-danger">
                        {describeShiftsError(check.error, t)}
                    </Text>
                ) : null}

                {place.action === "request" ? (
                    <Text className="text-sm text-text-secondary">{t("shiftsRequestHint")}</Text>
                ) : null}

                {refusals.length > 0 || warnings.length > 0 ? (
                    <View className="gap-1.5">
                        {refusals.map(refusal => (
                            <RequirementRow
                                key={`r-${refusal.code}`}
                                // A request goes to the leader, who may say yes anyway.
                                state={place.action === null ? "block" : "warn"}
                                text={describeRefusal(refusal, t)}
                            />
                        ))}
                        {warnings.map(text => (
                            <RequirementRow key={`w-${text}`} state="warn" text={text} />
                        ))}
                    </View>
                ) : null}

                {place.action === "take" ? (
                    <Button
                        disabled={isBusy || check.data?.allowed === false}
                        onPress={() => run(shiftActions.take(placeId))}
                    >
                        <Text className="text-surface">{t("shiftsTake")}</Text>
                    </Button>
                ) : place.requested ? (
                    <Button
                        variant="secondary"
                        disabled={isBusy}
                        onPress={() => run(shiftActions.withdrawRequest(place.shift_id))}
                    >
                        <Text>{t("shiftsRequestWithdraw")}</Text>
                    </Button>
                ) : place.action === "request" ? (
                    <Button
                        disabled={isBusy}
                        onPress={() => run(shiftActions.request(place.shift_id))}
                    >
                        <Text className="text-surface">{t("shiftsRequest")}</Text>
                    </Button>
                ) : null}
            </ScrollView>
        </DashboardShellLayout>
    )
}

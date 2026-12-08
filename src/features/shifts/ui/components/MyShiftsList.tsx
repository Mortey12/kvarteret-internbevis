import type { TFunction } from "i18next"
import type React from "react"
import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { RefreshControl, ScrollView, View } from "react-native"
import type { ShiftNotice } from "@/features/shifts/domain/shiftNotice"
import type { OwnPlacement } from "@/features/shifts/domain/shiftsSchemas"
import {
    formatDayLabel,
    formatTimeRange,
    groupByDay,
    isLateAbsence,
    isUpcoming,
    joinNames,
} from "@/features/shifts/domain/shiftsView"
import { MessagePrompt } from "@/features/shifts/ui/components/MessagePrompt"
import { QualificationsSection } from "@/features/shifts/ui/components/QualificationsSection"
import { ShiftActionBanner } from "@/features/shifts/ui/components/ShiftActionBanner"
import {
    describeShiftsError,
    placeKindLabel,
} from "@/features/shifts/ui/components/ShiftsErrorText"
import { ShiftsStateMessage } from "@/features/shifts/ui/components/ShiftsStateMessage"
import { type ShiftAction, shiftActions } from "@/features/shifts/vm/shiftActions"
import { useShiftActions } from "@/features/shifts/vm/useShiftActions"
import { usePlacements } from "@/features/shifts/vm/useShiftsQueries"
import { useThemeRuntimeColors } from "@/shared/theme/use-theme-runtime-colors"
import { Button } from "@/shared/ui/Button"
import { Card } from "@/shared/ui/Card"
import { Text } from "@/shared/ui/Text"

// "Opplæring: du lærer opp Kari (skjenker)." / "Opplæringsskift: Even lærer deg opp."
const trainingLine = (placement: OwnPlacement, t: TFunction): string | null => {
    const training = placement.training
    if (!training) return null
    const and = t("shiftsAnd")
    if (training.role === "trainer") {
        const people = training.people.map(
            p => `${p.name} (${placeKindLabel(p.place_kind, t).toLocaleLowerCase()})`,
        )
        return t("shiftsTrainingTrainer", { people: joinNames(people, and) })
    }
    return training.people.length > 0
        ? t("shiftsTrainingTrainee", {
              people: joinNames(
                  training.people.map(p => p.name),
                  and,
              ),
          })
        : t("shiftsTrainingTraineeAlone")
}

interface MyShiftCardProps {
    placement: OwnPlacement
    busy: boolean
    perform: (action: ShiftAction) => Promise<boolean>
}

const MyShiftCard = ({ placement, busy, perform }: MyShiftCardProps): React.JSX.Element => {
    const { t } = useTranslation()
    const [asking, setAsking] = useState(false)
    const id = placement.placement_id
    const training = trainingLine(placement, t)
    // A leader may set other times for one person, e.g. coming an hour late.
    const ownTimes =
        placement.arrives_at || placement.leaves_at
            ? formatTimeRange(
                  placement.arrives_at ?? placement.starts_at,
                  placement.leaves_at ?? placement.ends_at,
              )
            : null

    return (
        <Card variant="elevated" className="gap-2 p-4">
            <View className="flex-row items-baseline justify-between gap-3">
                <Text className="flex-1 text-base font-semibold">{placement.title}</Text>
                <Text className="text-sm text-text-secondary">
                    {formatTimeRange(placement.starts_at, placement.ends_at)}
                </Text>
            </View>
            <Text className="text-sm text-text-secondary">
                {placement.venue} · {placeKindLabel(placement.place_kind, t)}
            </Text>
            {ownTimes ? (
                <Text className="text-sm text-state-info">
                    {t("shiftsOwnTimes", { times: ownTimes })}
                </Text>
            ) : null}
            {training ? <Text className="text-sm text-state-info">{training}</Text> : null}
            {placement.absent ? (
                <Text className="text-sm text-state-warning">{t("shiftsAbsentMarked")}</Text>
            ) : null}

            {asking ? (
                <MessagePrompt
                    prompt={t("shiftsAbsencePrompt")}
                    note={
                        isLateAbsence(placement, new Date())
                            ? { text: t("shiftsAbsenceLate"), tone: "warning" }
                            : { text: t("shiftsAbsenceResponsible"), tone: "info" }
                    }
                    confirmLabel={t("shiftsAbsenceConfirm")}
                    destructive
                    disabled={busy}
                    onCancel={() => setAsking(false)}
                    onConfirm={message =>
                        void perform(shiftActions.reportAbsence(id, message)).then(
                            ok => ok && setAsking(false),
                        )
                    }
                />
            ) : (
                <View className="gap-2 pt-1">
                    {placement.absent ? (
                        <Button
                            variant="secondary"
                            disabled={busy}
                            onPress={() => void perform(shiftActions.withdrawAbsence(id))}
                        >
                            <Text>{t("shiftsAbsenceWithdraw")}</Text>
                        </Button>
                    ) : (
                        <Button variant="secondary" disabled={busy} onPress={() => setAsking(true)}>
                            <Text>{t("shiftsAbsenceReport")}</Text>
                        </Button>
                    )}
                </View>
            )}
        </Card>
    )
}

interface MyShiftsListProps {
    // Shown at the top, for example after taking a place.
    notice?: ShiftNotice | null
}

export const MyShiftsList = ({ notice = null }: MyShiftsListProps): React.JSX.Element => {
    const { t, i18n } = useTranslation()
    const { textPrimary } = useThemeRuntimeColors()
    const query = usePlacements()
    const { perform, isBusy, feedback } = useShiftActions()
    const [pulling, setPulling] = useState(false)
    const days = useMemo(() => {
        const now = new Date()
        return groupByDay((query.data ?? []).filter(item => isUpcoming(item, now)))
    }, [query.data])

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
            keyboardShouldPersistTaps="handled"
            refreshControl={
                <RefreshControl
                    refreshing={pulling}
                    onRefresh={() => void onRefresh()}
                    tintColor={textPrimary}
                />
            }
        >
            <ShiftActionBanner
                feedback={feedback ?? (notice ? { kind: "success", notice } : null)}
            />
            {query.isPending ? (
                <ShiftsStateMessage kind="loading" />
            ) : query.isError && !query.data ? (
                <ShiftsStateMessage
                    kind="error"
                    message={describeShiftsError(query.error, t)}
                    onRetry={() => void query.refetch()}
                />
            ) : days.length === 0 ? (
                <ShiftsStateMessage kind="empty" message={t("shiftsMineEmpty")} />
            ) : (
                days.map(day => (
                    <View key={day.day} className="gap-2">
                        <Text className="text-sm font-semibold text-text-secondary">
                            {formatDayLabel(day.day, i18n.language)}
                        </Text>
                        {day.items.map(placement => (
                            <MyShiftCard
                                key={placement.placement_id}
                                placement={placement}
                                busy={isBusy}
                                perform={perform}
                            />
                        ))}
                    </View>
                ))
            )}
            <QualificationsSection busy={isBusy} perform={perform} />
        </ScrollView>
    )
}

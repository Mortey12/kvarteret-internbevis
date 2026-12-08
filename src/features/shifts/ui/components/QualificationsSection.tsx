import type { TFunction } from "i18next"
import type React from "react"
import { useTranslation } from "react-i18next"
import { Switch, View } from "react-native"
import { canChooseTrainees } from "@/features/shifts/domain/shiftsView"
import {
    describeShiftsError,
    placeKindLabel,
} from "@/features/shifts/ui/components/ShiftsErrorText"
import { type ShiftAction, shiftActions } from "@/features/shifts/vm/shiftActions"
import { useQualifications, useShiftGroups } from "@/features/shifts/vm/useShiftsQueries"
import { Text } from "@/shared/ui/Text"

interface QualificationsSectionProps {
    busy: boolean
    perform: (action: ShiftAction) => Promise<boolean>
}

const TRAINEES_KEYS: Readonly<Record<string, string>> = {
    skiftleder: "shiftsTrainsSkiftleder",
    skjenker: "shiftsTrainsSkjenker",
}

const traineesLabel = (placeKind: string, t: TFunction): string =>
    t(TRAINEES_KEYS[placeKind] ?? "shiftsTrainsOther", { kind: placeKindLabel(placeKind, t) })

// The volunteer's own qualifications, with a switch for taking people in training on their
// shifts where that is the volunteer's choice (see canChooseTrainees).
export const QualificationsSection = ({
    busy,
    perform,
}: QualificationsSectionProps): React.JSX.Element | null => {
    const { t } = useTranslation()
    const query = useQualifications()
    const groups = useShiftGroups()
    if (query.isError) {
        return (
            <Text className="text-sm text-state-danger">{describeShiftsError(query.error, t)}</Text>
        )
    }
    if (!query.data || query.data.length === 0) return null
    const groupName = (groupId: number): string =>
        groups.data?.find(group => group.group_id === groupId)?.name ?? ""

    return (
        <View className="gap-2 pt-6">
            <Text className="text-sm font-semibold text-text-secondary">
                {t("shiftsQualifications")}
            </Text>
            {/* Not a Card: it must not look like one more shift in the list above. */}
            <View className="gap-3 rounded-xl border border-border p-4">
                {query.data.map(item => {
                    const approved = item.status === "approved"
                    const trains = canChooseTrainees(item, query.data)
                    return (
                        <View key={`${item.group_id}-${item.place_kind}`} className="gap-1">
                            <View className="flex-row items-baseline justify-between gap-3">
                                <Text className="flex-1 text-sm font-medium">
                                    {[groupName(item.group_id), placeKindLabel(item.place_kind, t)]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </Text>
                                <Text className="text-sm text-text-secondary">
                                    {t(
                                        approved
                                            ? "shiftsQualificationApproved"
                                            : "shiftsQualificationInTraining",
                                    )}
                                </Text>
                            </View>
                            {trains ? (
                                <View className="flex-row items-center justify-between gap-3">
                                    <Text className="flex-1 text-sm">
                                        {traineesLabel(item.place_kind, t)}
                                    </Text>
                                    <Switch
                                        accessibilityLabel={traineesLabel(item.place_kind, t)}
                                        value={item.takes_trainees}
                                        disabled={busy}
                                        onValueChange={value =>
                                            void perform(
                                                shiftActions.setTakesTrainees(
                                                    item.group_id,
                                                    item.place_kind,
                                                    value,
                                                ),
                                            )
                                        }
                                    />
                                </View>
                            ) : null}
                        </View>
                    )
                })}
            </View>
        </View>
    )
}

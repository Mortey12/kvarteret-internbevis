import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router"
import React, { useCallback, useEffect, useState } from "react"
import { setPendingRoute } from "@/app/navigation/pendingRoute"
import { useSession } from "@/app/providers/SessionProvider"
import { ShiftsScreen } from "@/features/shifts/ui/screens/ShiftsScreen"

type Params = { tab?: string; notice?: string; bar?: string; dag?: string }

export default function SkiftTabRoute(): React.JSX.Element {
    const { user, isAnonymous } = useSession()
    const router = useRouter()
    const { tab, notice, bar, dag } = useLocalSearchParams<Params>()
    // The tab, notice and day link are held here and dropped from the params, so they apply
    // once and not on every return. The screen stays mounted, so it follows the held values.
    const [shownTab, setShownTab] = useState<string | null>(null)
    const [shownNotice, setShownNotice] = useState<string | null>(null)
    const [shownDay, setShownDay] = useState<{ bar: string; dag: string } | null>(null)

    useEffect(() => {
        if (!user || (!tab && !notice && !bar && !dag)) return
        if (tab) setShownTab(tab)
        if (notice) setShownNotice(notice)
        if (bar && dag) setShownDay({ bar, dag })
        router.setParams({ tab: undefined, notice: undefined, bar: undefined, dag: undefined })
    }, [user, tab, notice, bar, dag, router])

    useFocusEffect(
        useCallback(
            () => () => {
                setShownTab(null)
                setShownNotice(null)
                setShownDay(null)
            },
            [],
        ),
    )

    if (!user) {
        // A leader's link to free places: sign in first, then come back to it.
        if (!isAnonymous && bar && dag) {
            setPendingRoute({ pathname: "/(tabs)/skift", params: { tab: "open", bar, dag } })
            return <Redirect href="/login" />
        }
        return <Redirect href="/(tabs)/kvarteret" />
    }

    return (
        <ShiftsScreen
            requestedTab={shownTab}
            notice={shownNotice}
            requestedBar={shownDay?.bar ?? null}
            requestedDay={shownDay?.dag ?? null}
        />
    )
}

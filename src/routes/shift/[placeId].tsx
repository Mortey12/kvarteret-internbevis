import { useLocalSearchParams, useRouter } from "expo-router"
import React from "react"
import { PlaceDetailScreen } from "@/features/shifts/ui/screens/PlaceDetailScreen"

export default function ShiftPlaceRoute(): React.JSX.Element {
    const router = useRouter()
    const { placeId } = useLocalSearchParams<{ placeId: string }>()
    return (
        <PlaceDetailScreen
            placeId={Number(placeId)}
            onDone={notice =>
                router.dismissTo({
                    pathname: "/(tabs)/skift",
                    // A taken place shows under Mine; a request stays under Ledige.
                    params: { tab: notice === "taken" ? "mine" : "open", notice },
                })
            }
        />
    )
}

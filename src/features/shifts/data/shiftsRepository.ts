import {
    createShiftsRequester,
    type ShiftsSessionAccess,
} from "@/features/shifts/data/shiftsRequester"
import {
    freePlacesSchema,
    ownPlacementsSchema,
    ownQualificationSchema,
    ownQualificationsSchema,
    placeCheckSchema,
    placementResultSchema,
    placementSchema,
    shiftGroupsSchema,
    wishItemsSchema,
} from "@/features/shifts/domain/shiftsSchemas"
import type { WishAnswerItem } from "@/features/shifts/domain/wishCalendar"

// Personal's Skiftlista routes for one volunteer, under /api/v1/mobile-card/shifts
// (kvarteret-personal app/api/v1/mobile_shifts.py). Every response is parsed here.
export const createShiftsRepository = (session: ShiftsSessionAccess) => {
    const request = createShiftsRequester(session)

    return {
        listGroups: () => request({ path: "/groups", schema: shiftGroupsSchema }),
        listPlacements: () => request({ path: "/placements", schema: ownPlacementsSchema }),
        // Days are "YYYY-MM-DD"; the server allows at most 62 days.
        listFreePlaces: (first: string, last: string) =>
            request({ path: "/free-places", query: { first, last }, schema: freePlacesSchema }),
        checkPlace: (placeId: number) =>
            request({ path: `/places/${placeId}/check`, schema: placeCheckSchema }),
        takePlace: (placeId: number) =>
            request({
                method: "POST",
                path: `/places/${placeId}/placement`,
                schema: placementResultSchema,
            }),
        reportAbsence: (placementId: number, message?: string) =>
            request({
                method: "POST",
                path: `/placements/${placementId}/absence`,
                body: message ? { message } : {},
                schema: placementSchema,
            }),
        withdrawAbsence: (placementId: number) =>
            request({
                method: "DELETE",
                path: `/placements/${placementId}/absence`,
                schema: placementSchema,
            }),
        // "YYYY-MM": the month's shifts in draft weeks, with this volunteer's answers.
        listWishes: (month: string) =>
            request({ path: "/wishes", query: { month }, schema: wishItemsSchema }),
        // Draft weeks take want, can or cannot. In a published week "want" asks for the shift
        // and "cannot" takes the request back.
        setWishes: (answers: WishAnswerItem[]) =>
            request({ method: "PUT", path: "/wishes", body: { answers }, schema: null }),
        listQualifications: () =>
            request({ path: "/qualifications", schema: ownQualificationsSchema }),
        setTakesTrainees: (groupId: number, placeKind: string, takesTrainees: boolean) =>
            request({
                method: "PUT",
                path: `/qualifications/${groupId}/${placeKind}/takes-trainees`,
                body: { takes_trainees: takesTrainees },
                schema: ownQualificationSchema,
            }),
    }
}

export type ShiftsRepository = ReturnType<typeof createShiftsRepository>

import { useRouteLoaderData } from "react-router-dom";
import type { protectedLoader } from "../router/loaders/auth";
import { PROTECTED_ROUTE_ID } from "../router/route-ids";

/** Data of the user shown in the menu (number of leagues), loaded by protectedLoader. Null if it could not be read. */
export function useManagerSummary() {
    const data = useRouteLoaderData<typeof protectedLoader>(PROTECTED_ROUTE_ID);

    if (!data) {
        throw new Error('useManagerSummary must be used inside a route nested under the protected layout');
    }
    return data.summary;
}

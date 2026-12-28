import type { Ref } from "react";
import type { LeagueOverview } from "../../router/loaders/league";
import { freePlacesNote } from "../../utils/league";
import { CloseDialogButton, ModalDialog } from "../ModalDialog";
import { InvitePanel } from "./InvitePanel";

/** Invitation to a league (code, link and QR) without leaving the leagues page. */
export function InviteDialog({ref, league}: Readonly<{ref: Ref<HTMLDialogElement>; league: LeagueOverview}>) {
    return (
        <ModalDialog ref={ref} title={`Invita a «${league.name}»`}>
            <InvitePanel
                leagueName={league.name}
                joinCode={league.joinCode}
                note={freePlacesNote(league.membersCount, league.maxTeams)}
            />
            <div className="flex justify-end">
                <CloseDialogButton label="Cerrar"/>
            </div>
        </ModalDialog>
    );
}

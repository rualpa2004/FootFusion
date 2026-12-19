import { ChevronLeft } from "lucide-react";
import { Link, useLoaderData } from "react-router-dom";
import { PageHeader } from "../components/layout/PageHeader";
import { InvitePanel } from "../components/league/InvitePanel";
import { LeagueSettingsPanel } from "../components/league/LeagueSettingsPanel";
import { OwnerBadge } from "../components/league/OwnerBadge";
import { RenameLeague } from "../components/league/RenameLeague";
import { StandingsPanel } from "../components/league/StandingsPanel";
import { useAuth } from "../hooks/useAuth";
import { useLiveRevalidation } from "../hooks/useLiveRevalidation";
import type { leagueDetailLoader } from "../router/loaders/league";
import type { MatchdayScores } from "../services/matchday.service";
import type { Matchday } from "../services/team.service";
import { buildStandings } from "../utils/league";
import { buildMatchdayStandings, isProvisional } from "../utils/matchday";

function freePlacesNote(membersCount: number, maxTeams: number): string {
    const freePlaces = maxTeams - membersCount;
    if (freePlaces <= 0) {
        return 'La liga está completa.';
    }
    const places = freePlaces === 1 ? 'Queda 1 plaza' : `Quedan ${freePlaces} plazas`;
    return `${places}. Comparte el código, el enlace o el QR para que se unan.`;
}

// Matchday whose provisional points are part of the total: the one being played or the last one, until it is closed.
function pendingMatchdayOf(scores: MatchdayScores | null, matchdays: Matchday[]): Matchday | null {
    const live = matchdays.find((matchday) => matchday.status === 'LIVE');
    if (live) return live;
    return scores && isProvisional(scores) ? scores.matchday : null;
}

export function LeagueDetailPage() {
    const {league, matchdays, scores, selected, loadedAt} = useLoaderData<typeof leagueDetailLoader>();
    const {profile} = useAuth();
    const standings = buildStandings(league.members, profile.id);
    const matchdayStandings = selected ? buildMatchdayStandings(selected.teams, league.members, profile.id) : [];
    const pendingMatchday = pendingMatchdayOf(scores, matchdays);
    // The points loaded tell whether the matchday of the tab (the last started one) is already scored
    const tabFinal = scores && scores.matchday.number === matchdays[0]?.number ? scores.final : null;
    useLiveRevalidation(pendingMatchday !== null || (selected !== null && isProvisional(selected)));
    const competitionNames = league.competitions.map((competition) => competition.name).join(' · ');

    return (
        <>
            <Link to="/leagues" className="flex items-center gap-1.5 self-start text-[13px] text-muted hover:text-white">
                <ChevronLeft className="size-4" aria-hidden/>Volver a mis ligas
            </Link>
            <PageHeader
                title={league.name}
                subtitle={`${competitionNames} · ${league.members.length} / ${league.maxTeams} equipos`}
                titleAside={
                    <>
                        {/* key: if the name changes, the dialog starts again with the new one. */}
                        {league.canRename && <RenameLeague key={league.name} currentName={league.name}/>}
                        {league.isOwner && <OwnerBadge/>}
                    </>
                }
            />

            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                <StandingsPanel
                    standings={standings}
                    matchdays={matchdays}
                    selected={selected}
                    matchdayStandings={matchdayStandings}
                    pendingMatchday={pendingMatchday}
                    tabFinal={tabFinal}
                    loadedAt={loadedAt}
                />

                <div className="flex flex-col gap-5">
                    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6">
                        <h2 className="font-display text-lg font-bold text-white">INVITA A TUS AMIGOS</h2>
                        <InvitePanel
                            leagueName={league.name}
                            joinCode={league.joinCode}
                            note={freePlacesNote(league.members.length, league.maxTeams)}
                        />
                    </section>
                    <LeagueSettingsPanel league={league}/>
                </div>
            </div>
        </>
    );
}

import type { Fixture, FixtureTeam, PublicCompetition } from "../../services/public.service";
import { formatClockTime } from "../../utils/format";
import { roundLabel } from "../../utils/public-stats";
import { CompetitionLogo } from "../league/CompetitionLogo";

function Crest({team}: Readonly<{team: FixtureTeam | null}>) {
    return team?.logo
        ? <img src={team.logo} alt="" loading="lazy" className="size-7 shrink-0 rounded-full bg-white object-contain p-0.5"/>
        : <span aria-hidden className="size-7 shrink-0 rounded-full bg-surface-raised"/>;
}

interface MatchRowProps {
    match: Fixture;
    competition?: PublicCompetition;
    /** First match of the matchday: the one that locks the lineups. */
    locksLineups: boolean;
}

export function MatchRow({match, competition, locksLineups}: Readonly<MatchRowProps>) {
    const {home, away} = match;
    const detail = [competition?.name ?? match.competitionName, roundLabel(match.round)].filter(Boolean).join(' · ');

    return (
        <li className={`grid grid-cols-[48px_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 rounded-xl border bg-surface px-4 py-3 text-[13.5px] md:grid-cols-[56px_minmax(0,1fr)_32px_minmax(0,1fr)_200px] ${locksLineups ? 'border-warning/45' : 'border-line'}`}>
            <time dateTime={match.date} className="row-span-2 font-display text-base font-extrabold text-white md:row-span-1">{formatClockTime(match.date)}</time>
            <span className="flex min-w-0 items-center gap-2.5 font-bold text-white md:flex-row-reverse md:text-right">
                <Crest team={home}/><span className="truncate">{home?.name ?? 'Por determinar'}</span>
            </span>
            <span className="hidden text-center text-[11px] font-extrabold text-subtle md:block">VS</span>
            <span className="flex min-w-0 items-center gap-2.5 font-bold text-white">
                <Crest team={away}/><span className="truncate">{away?.name ?? 'Por determinar'}</span>
            </span>
            <span className="col-start-2 flex min-w-0 flex-wrap items-center gap-1.5 text-[11.5px] text-muted md:col-start-auto md:justify-end">
                {competition && <CompetitionLogo competition={competition}/>}{detail}
                {locksLineups && <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-extrabold text-warning">Cierra las alineaciones</span>}
            </span>
        </li>
    );
}

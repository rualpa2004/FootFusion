import { UserRound } from "lucide-react";
import type { TeamOfTheMatchday, TeamOfTheMatchdayPlayer } from "../../services/public.service";
import { formatPoints } from "../../utils/format";
import { emptyDraft, isFormation, slotPosition } from "../../utils/lineup";
import { playersBySlot } from "../../utils/public-stats";
import { LineupPitch } from "../lineup/LineupPitch";
import { POSITION_COLORS } from "../position-styles";
import { EmptyNote, PublicSection } from "./PublicSection";

const TITLE = 'Once ideal';

function IdealPlayer({slot, player}: Readonly<{slot: string; player: TeamOfTheMatchdayPlayer}>) {
    return (
        <div className="flex w-[76px] flex-col items-center gap-1 text-center sm:w-[84px]">
            <span className={`relative flex size-12 items-center justify-center rounded-full border-2 bg-surface ${POSITION_COLORS[slotPosition(slot)]}`}>
                {player.photo
                    ? <img src={player.photo} alt="" className="size-full rounded-full object-cover"/>
                    : <UserRound className="size-6" strokeWidth={1.5} aria-hidden/>}
                {player.teamLogo && (
                    <img src={player.teamLogo} alt={player.teamName ?? ''} className="absolute -right-1.5 -bottom-1 size-5 rounded-full bg-white object-contain p-px"/>
                )}
            </span>
            <span title={player.name} className="max-w-full truncate rounded bg-background/70 px-1 text-[11px] font-bold text-white">{player.name}</span>
            <span className="min-w-8 rounded-md bg-primary px-1.5 py-0.5 font-display text-[13px] leading-none font-extrabold text-background">
                {formatPoints(player.points)}<span className="sr-only"> puntos</span>
            </span>
        </div>
    );
}

/** Best eleven of the last closed matchday, on the same pitch as the lineups. */
export function TeamOfTheMatchdayPitch({team}: Readonly<{team: TeamOfTheMatchday | null}>) {
    if (!team || !isFormation(team.formation)) {
        return <PublicSection title={TITLE}><EmptyNote>Todavía no hay jornadas terminadas.</EmptyNote></PublicSection>;
    }

    const players = playersBySlot(team.formation, team.players);
    return (
        <PublicSection
            title={`${TITLE} de la jornada ${team.matchday}`}
            lead={`Los 11 que más puntuaron en un ${team.formation} · ${formatPoints(team.total)} pts`}
        >
            <LineupPitch
                draft={emptyDraft(team.formation)}
                renderSlot={(slot) => {
                    const player = players.get(slot);
                    return player ? <IdealPlayer slot={slot} player={player}/> : null;
                }}
            />
        </PublicSection>
    );
}

import { UserRound } from "lucide-react";
import { useId } from "react";
import type { PositionGroup } from "../../config/league.constants";
import type { StarterScore } from "../../services/matchday.service";
import { formatPoints as signedPoints } from "../../utils/format";
import { zoneLabel } from "../../utils/matchday";
import { POSITION_COLORS } from "../position-styles";

// Multiplier of the captain shown next to his points.
const CAPTAIN_LABEL = 'C ×1,5';

// Colour of a points badge: green when he scored, red when he lost points, grey with 0 or when he did not play.
function pointsBadgeClasses(starter: StarterScore): string {
    if (starter.matchesPlayed === 0) return 'border border-dashed border-line-strong text-subtle';
    if (starter.points > 0) return 'bg-primary text-background';
    if (starter.points < 0) return 'bg-danger text-white';
    return 'bg-surface-raised text-muted';
}

interface ScoredPlayerProps {
    position: PositionGroup;
    starter?: StarterScore;
    /** Multiplier of the league in the final matchdays, for the zone chip. */
    factor: number | null;
}

function Detail({id, starter, factor}: Readonly<{id: string; starter: StarterScore; factor: number | null}>) {
    return (
        <span
            id={id}
            role="tooltip"
            className="pointer-events-none absolute top-0 left-[88px] z-20 hidden w-52 flex-col gap-0.5 rounded-lg border border-line-strong bg-surface p-3 text-left text-[11.5px] leading-[1.55] text-muted shadow-[0_16px_32px_rgba(0,0,0,.5)] group-hover:flex group-focus-visible:flex"
        >
            <b className="text-white">{starter.name} · {signedPoints(starter.points)} pts</b>
            <span className="flex justify-between"><span>Partidos jugados</span><span>{starter.matchesPlayed}</span></span>
            <span className="flex justify-between"><span>Media sin multiplicar</span><span>{signedPoints(starter.basePoints)}</span></span>
            <span className="flex justify-between"><span>Capitán</span><span>{starter.captain ? 'Sí (×1,5)' : 'No'}</span></span>
            <span className="flex justify-between"><span>Multiplicador</span><span>{starter.zone ? zoneLabel(starter.zone, factor) : '—'}</span></span>
        </span>
    );
}

/** A starter of a played matchday: photo with crest and captain mark, name, points and, on hover or focus, the detail. */
export function ScoredPlayer({position, starter, factor}: Readonly<ScoredPlayerProps>) {
    const detailId = useId();

    if (!starter) {
        return (
            <div className="flex w-[84px] flex-col items-center gap-1 p-1 text-center">
                <span className="flex size-14 items-center justify-center rounded-full border-2 border-dashed border-line-strong bg-surface/60"/>
                <span className="rounded bg-background/70 px-1 text-[11px] font-bold text-subtle">Vacío</span>
            </div>
        );
    }

    // The slot says the position he played in; it is the same as his own, which the backend validated when saving
    const ring = POSITION_COLORS[starter.positionGroup ?? position];
    const label = `${starter.name}: ${signedPoints(starter.points)} puntos${starter.captain ? ', capitán' : ''}`;

    // A button, so the detail can also be reached with the keyboard
    return (
        <button
            type="button"
            aria-label={label}
            aria-describedby={detailId}
            className="group relative flex w-[84px] flex-col items-center gap-1 rounded-lg p-1 text-center outline-none focus-visible:outline-2 focus-visible:outline-primary"
        >
            <span className={`relative flex size-14 items-center justify-center rounded-full border-2 bg-surface ${ring}`}>
                {starter.photo
                    ? <img src={starter.photo} alt="" className="size-full rounded-full object-cover"/>
                    : <UserRound className="size-7" strokeWidth={1.5} aria-hidden/>}
                {starter.captain && (
                    <span aria-hidden className="absolute -top-1.5 -left-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-black text-background">C</span>
                )}
                {starter.teamLogo && (
                    <img src={starter.teamLogo} alt="" className="absolute -right-1.5 -bottom-1 size-5 rounded-full bg-white object-contain p-px"/>
                )}
            </span>
            <span className="max-w-full truncate rounded bg-background/70 px-1 text-[11px] font-bold text-white">{starter.name}</span>
            <span aria-hidden className="flex items-center gap-1">
                <span className={`min-w-8 rounded-md px-1.5 py-0.5 font-display text-[13px] font-extrabold ${pointsBadgeClasses(starter)}`}>
                    {starter.matchesPlayed === 0 ? 'No jugó' : signedPoints(starter.points)}
                </span>
                {starter.captain && <span className="rounded bg-warning px-1 py-px text-[9px] font-black text-[#1A1300]">{CAPTAIN_LABEL}</span>}
                {starter.zone && (
                    <span className={`rounded px-1 py-px text-[9px] font-extrabold ${starter.zone === 'RELEGATION' ? 'bg-warning/15 text-warning' : 'bg-sky-400/15 text-sky-300'}`}>
                        {zoneLabel(starter.zone, factor)}
                    </span>
                )}
            </span>
            <Detail id={detailId} starter={starter} factor={factor}/>
        </button>
    );
}

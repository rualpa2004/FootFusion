import { Trophy, UserPlus } from "lucide-react";
import { useRef } from "react";
import { Link } from "react-router-dom";
import type { LeagueOverview } from "../../router/loaders/league";
import { formatEuros } from "../../utils/format";
import { SECONDARY_BUTTON_CLASSES } from "../form/button-styles";
import { CompetitionChip } from "./CompetitionLogo";
import { InviteDialog } from "./InviteDialog";
import { OwnerBadge } from "./OwnerBadge";

function Rule({label, value, disabled = false}: Readonly<{label: string; value: string; disabled?: boolean}>) {
    return (
        <div className="flex min-w-0 flex-col gap-0.5 rounded-[10px] bg-background p-2.5">
            <dt className="truncate text-[11px] text-muted">{label}</dt>
            <dd className={`text-[12.5px] font-bold ${disabled ? 'text-subtle' : 'text-white'}`}>{value}</dd>
        </div>
    );
}

/** Card of the leagues page: who is in the league, its main rules and the way to invite others. */
export function LeagueCard({league}: Readonly<{league: LeagueOverview}>) {
    const inviteDialogRef = useRef<HTMLDialogElement>(null);
    const occupancy = Math.min(100, (league.membersCount / league.maxTeams) * 100);
    const full = league.membersCount >= league.maxTeams;
    const {captainEnabled, multipliers} = league;

    return (
        <article
            aria-labelledby={`league-${league.id}`}
            className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5"
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 id={`league-${league.id}`} className="font-display text-lg font-extrabold break-words text-white">{league.name}</h2>
                    <p className="truncate text-xs text-muted">Tu equipo: <b className="font-semibold text-text">{league.team.name}</b></p>
                </div>
                {league.isOwner && <OwnerBadge/>}
            </div>

            <div className="flex flex-wrap gap-1.5">
                {league.competitions.map((competition) => (
                    <CompetitionChip key={competition.id} competition={competition}/>
                ))}
            </div>

            <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex justify-between text-muted">
                    <span>Miembros</span>
                    <span className="font-bold text-white">{league.membersCount} / {league.maxTeams}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-raised">
                    <span className="block h-full rounded-full bg-primary" style={{width: `${occupancy}%`}}/>
                </div>
            </div>

            <dl className="grid grid-cols-3 gap-2">
                <Rule label="Capitán" value={captainEnabled ? 'Sí' : 'No'} disabled={!captainEnabled}/>
                <Rule label="Multiplicador" value={multipliers.enabled ? `x${multipliers.factor}` : 'No'} disabled={!multipliers.enabled}/>
                <Rule label="Por punto" value={formatEuros(league.pointReward)}/>
            </dl>

            <div className="mt-auto flex flex-wrap items-center gap-2.5">
                <Link to={`/leagues/${league.id}`} className={`${SECONDARY_BUTTON_CLASSES} flex-1`}>
                    <Trophy className="size-4" aria-hidden/>Ver liga
                </Link>
                {full ? (
                    <span className="flex-1 text-center text-xs text-subtle">Liga completa</span>
                ) : (
                    <button type="button" onClick={() => inviteDialogRef.current?.showModal()} className={`${SECONDARY_BUTTON_CLASSES} flex-1`}>
                        <UserPlus className="size-4" aria-hidden/>Invitar
                    </button>
                )}
            </div>

            {!full && <InviteDialog ref={inviteDialogRef} league={league}/>}
        </article>
    );
}

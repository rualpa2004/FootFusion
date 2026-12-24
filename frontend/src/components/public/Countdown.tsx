import { useNow } from "../../hooks/useNow";
import { formatMatchdayTime, timeRemaining } from "../../utils/format";

interface CountdownProps {
    locksAt: string;
    clockOffsetMs?: number;
}

function plural(value: number, one: string, many: string): string {
    return `${value} ${value === 1 ? one : many}`;
}

/**
 * Time left until the lineups lock, always with the date. The game runs on a clock set back `clockOffsetMs` from the
 * real one, so without that value only the date is shown.
 */
export function Countdown({locksAt, clockOffsetMs}: Readonly<CountdownProps>) {
    const now = useNow();
    const left = clockOffsetMs === undefined ? null : timeRemaining(locksAt, now - clockOffsetMs);
    const locked = clockOffsetMs !== undefined && left === null;

    return (
        <div className="flex flex-col gap-2.5">
            <p className="text-xs text-muted">
                {locked ? 'Las alineaciones se cerraron el ' : 'Las alineaciones se cierran el '}
                <b className="text-white">{formatMatchdayTime(locksAt)}</b>
            </p>
            {left && (
                <div
                    role="timer"
                    aria-label={`Quedan ${plural(left.days, 'día', 'días')}, ${plural(left.hours, 'hora', 'horas')} y ${plural(left.minutes, 'minuto', 'minutos')}`}
                    className="flex gap-2"
                >
                    {[[left.days, 'DÍAS'], [left.hours, 'HORAS'], [left.minutes, 'MIN']].map(([value, label]) => (
                        <div key={label} aria-hidden className="flex-1 rounded-[10px] border border-line bg-background px-1.5 py-2.5 text-center">
                            <b className="block font-display text-[26px] leading-tight font-extrabold text-white">{value}</b>
                            <span className="text-[10.5px] tracking-wide text-muted">{label}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

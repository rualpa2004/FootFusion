import {Entity, PrimaryColumn, Column, ManyToOne, JoinColumn} from 'typeorm';
import {MatchdayScore} from './matchday-score.entity';
import {PlayerProperty} from './player-property.entity';

export enum ScoreZone {
    RELEGATION = "RELEGATION",
    CHAMPIONS = "CHAMPIONS"
}

// Starter of the lineup a team had when a matchday locked, with his points on it. Together, the rows of a matchday are
// the snapshot of that lineup, which can not change anymore.
@Entity("matchday_player_scores")
export class MatchdayPlayerScore {

    @PrimaryColumn()
    matchdayScoreId!: number;

    @PrimaryColumn({length: 5})
    slot!: string;

    @ManyToOne(() => MatchdayScore, (score) => score.players, {nullable: false, onDelete: 'CASCADE'})
    @JoinColumn({name: 'matchdayScoreId'})
    matchdayScore!: MatchdayScore;

    @ManyToOne(() => PlayerProperty, {nullable: false, onDelete: 'CASCADE'})
    @JoinColumn({name: 'playerPropertyId'})
    playerProperty!: PlayerProperty;

    @Column()
    playerPropertyId!: number;

    // Average of his matches without multipliers, rounded up
    @Column('int')
    basePoints!: number;

    // With the final matchdays multiplier and the captain
    @Column('int')
    points!: number;

    @Column('int')
    matchesPlayed!: number;

    @Column()
    captain!: boolean;

    // Zone whose multiplier changed his points (null when none did)
    @Column({type: 'enum', enum: ScoreZone, nullable: true})
    zone?: ScoreZone | null;
}

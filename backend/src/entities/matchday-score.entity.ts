import {Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, OneToMany, JoinColumn, Unique} from 'typeorm';
import {TeamFantasy} from './team-fantasy.entity';
import {MatchdayPlayerScore} from './matchday-player-score.entity';

// Final result of a team on a closed matchday. An incomplete lineup (less than 11 starters) scores 0 points; the money
// earned is never negative.
@Entity("matchday_scores")
@Unique(['teamFantasyId', 'matchday'])
export class MatchdayScore {

    @PrimaryGeneratedColumn()
    id!: number;

    @ManyToOne(() => TeamFantasy, {nullable: false, onDelete: 'CASCADE'})
    @JoinColumn({name: 'teamFantasyId'})
    teamFantasy!: TeamFantasy;

    @Column()
    teamFantasyId!: number;

    @Column('int')
    matchday!: number;

    @Column('int')
    points!: number;

    @Column()
    complete!: boolean;

    @Column('int')
    reward!: number;

    @Column({length: 5})
    formation!: string;

    @CreateDateColumn()
    closedAt!: Date;

    // Starters of the lineup used to score the matchday, with their points
    @OneToMany(() => MatchdayPlayerScore, (player) => player.matchdayScore)
    players!: MatchdayPlayerScore[];
}

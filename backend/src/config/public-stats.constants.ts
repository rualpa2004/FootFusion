// Anyone can open the page and the stats read many documents, so each variant (all the competitions or one of them) is
// computed at most once every 10 minutes
export const PUBLIC_STATS_CACHE_TTL_MS = 10 * 60 * 1000;

// "Los más en forma": points of the last closed matchdays
export const FORM_MATCHDAYS = 3;
export const FORM_PLAYERS_LIMIT = 5;

// Season leaders: top goal scorers and assisters
export const LEADERS_LIMIT = 5;

// Team of the matchday: best 4-3-3 of the last closed matchday
export const TEAM_OF_THE_MATCHDAY_FORMATION = '4-3-3';
export const TEAM_OF_THE_MATCHDAY_SHAPE = {GK: 1, DEF: 4, MID: 3, FWD: 3} as const;

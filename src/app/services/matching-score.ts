import type { MatchingCandidate, MatchingResult, MovieTasteProfile } from '../models/matching.model';

const MATCH_THRESHOLD = 75;
const YEAR_SIMILARITY_WINDOW = 10;

export function jaccardSimilarity<T>(first: readonly T[], second: readonly T[]): number {
  const firstSet = new Set(first);
  const secondSet = new Set(second);
  if (firstSet.size === 0 || secondSet.size === 0) {
    return 0;
  }

  let intersectionSize = 0;
  for (const value of firstSet) {
    if (secondSet.has(value)) {
      intersectionSize += 1;
    }
  }

  const unionSize = firstSet.size + secondSet.size - intersectionSize;
  return intersectionSize / unionSize;
}

// Houni n9arnou les snin b tna9os linear; far9 10 snin wala akther ya3ti 0.
export function yearSimilarity(first: readonly number[], second: readonly number[]): number {
  const firstYears = [...new Set(first.filter(Number.isInteger))];
  const secondYears = [...new Set(second.filter(Number.isInteger))];
  if (firstYears.length === 0 || secondYears.length === 0) {
    return 0;
  }

  const closeness = (firstYear: number, secondYear: number): number =>
    Math.max(0, 1 - Math.abs(firstYear - secondYear) / YEAR_SIMILARITY_WINDOW);
  const averageBestMatches = (source: number[], target: number[]): number =>
    source.reduce((total, year) => total + Math.max(...target.map((targetYear) => closeness(year, targetYear))), 0) /
    source.length;

  return (averageBestMatches(firstYears, secondYears) + averageBestMatches(secondYears, firstYears)) / 2;
}

export function calculateSimilarityScore(first: MovieTasteProfile, second: MovieTasteProfile): number {
  const weightedScore =
    jaccardSimilarity(first.movieIds, second.movieIds) * 0.4 +
    jaccardSimilarity(first.genreIds, second.genreIds) * 0.3 +
    jaccardSimilarity(first.actorIds, second.actorIds) * 0.2 +
    yearSimilarity(first.releaseYears, second.releaseYears) * 0.1;

  return Number((Math.min(1, Math.max(0, weightedScore)) * 100).toFixed(10));
}

export function findMatchingProfiles(
  currentUid: string,
  currentTaste: MovieTasteProfile,
  candidates: MatchingCandidate[],
): MatchingResult[] {
  return candidates
    .filter(({ profile, taste }) => profile.uid !== currentUid && profile.matchingEnabled && taste.movieIds.length > 0)
    .map(({ profile, taste }) => createMatchingResult(profile, currentTaste, taste))
    .filter((match) => match.score > MATCH_THRESHOLD)
    .sort((first, second) => second.score - first.score || first.firstName.localeCompare(second.firstName));
}

function createMatchingResult(
  profile: MatchingCandidate['profile'],
  first: MovieTasteProfile,
  second: MovieTasteProfile,
): MatchingResult {
  const sharedGenreIds = intersection(first.genreIds, second.genreIds);
  const sharedActorIds = intersection(first.actorIds, second.actorIds);

  return {
    uid: profile.uid,
    firstName: profile.firstName,
    lastName: profile.lastName,
    photoUrl: profile.photoUrl,
    score: calculateSimilarityScore(first, second),
    sharedMovieCount: intersection(first.movieIds, second.movieIds).length,
    sharedGenres: sharedGenreIds
      .map((id) => first.genreNames[id] ?? second.genreNames[id])
      .filter((name): name is string => Boolean(name)),
    sharedActors: sharedActorIds
      .map((id) => first.actorNames[id] ?? second.actorNames[id])
      .filter((name): name is string => Boolean(name)),
  };
}

function intersection(first: number[], second: number[]): number[] {
  const secondSet = new Set(second);
  return [...new Set(first)].filter((value) => secondSet.has(value));
}

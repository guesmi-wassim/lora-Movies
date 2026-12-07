import type { MatchingCandidate, MovieTasteProfile } from '../models/matching.model';
import { calculateSimilarityScore, findMatchingProfiles, jaccardSimilarity, yearSimilarity } from './matching-score';

const exactTaste: MovieTasteProfile = {
  movieIds: [1, 2],
  genreIds: [10, 20],
  actorIds: [100, 200],
  releaseYears: [2020, 2021],
  genreNames: { 10: 'Drama', 20: 'Comedy' },
  actorNames: { 100: 'Actor One', 200: 'Actor Two' },
};

function candidate(uid: string, taste: MovieTasteProfile, matchingEnabled = true): MatchingCandidate {
  return {
    profile: {
      uid,
      firstName: uid,
      lastName: 'User',
      photoUrl: null,
      matchingEnabled,
    },
    taste,
  };
}

describe('matching score', () => {
  it('calculates Jaccard similarity for movie, genre, and actor sets', () => {
    expect(jaccardSimilarity([1, 2, 2], [2, 3])).toBeCloseTo(1 / 3);
    expect(jaccardSimilarity([10, 20], [20, 30])).toBeCloseTo(1 / 3);
    expect(jaccardSimilarity([100, 200], [200, 300])).toBeCloseTo(1 / 3);
  });

  it('returns zero for empty sets and missing year data', () => {
    expect(jaccardSimilarity([], [])).toBe(0);
    expect(jaccardSimilarity([1], [])).toBe(0);
    expect(yearSimilarity([], [2020])).toBe(0);
    expect(calculateSimilarityScore({ ...exactTaste, actorIds: [] }, { ...exactTaste, actorIds: [] })).toBe(80);
  });

  it('uses a symmetric, bounded year similarity that decreases with distance', () => {
    expect(yearSimilarity([2020], [2021])).toBeCloseTo(0.9);
    expect(yearSimilarity([2020], [2021])).toBe(yearSimilarity([2021], [2020]));
    expect(yearSimilarity([2020], [2030])).toBe(0);
    expect(yearSimilarity([2020], [2050])).toBeGreaterThanOrEqual(0);
    expect(yearSimilarity([2020], [2050])).toBeLessThanOrEqual(1);
  });

  it('applies the requested weights and excludes scores at or below 75 percent', () => {
    const exactlySeventyFive: MovieTasteProfile = {
      ...exactTaste,
      actorIds: [999],
      releaseYears: [2025],
    };
    const belowSeventyFive: MovieTasteProfile = {
      ...exactlySeventyFive,
      actorIds: [999],
      releaseYears: [2035],
    };

    const currentTaste = { ...exactTaste, releaseYears: [2020] };
    expect(calculateSimilarityScore(currentTaste, exactlySeventyFive)).toBe(75);
    expect(calculateSimilarityScore(exactTaste, belowSeventyFive)).toBe(70);
    expect(findMatchingProfiles('viewer', currentTaste, [candidate('equal', exactlySeventyFive)])).toHaveLength(0);
    expect(findMatchingProfiles('viewer', currentTaste, [candidate('below', belowSeventyFive)])).toHaveLength(0);
  });

  it('returns deterministic matches above 75 percent with only shared taste details', () => {
    const matches = findMatchingProfiles('viewer', exactTaste, [
      candidate('same', exactTaste),
      candidate('viewer', exactTaste),
      candidate('opted-out', exactTaste, false),
      candidate('insufficient', { ...exactTaste, movieIds: [] }),
    ]);

    expect(matches).toEqual([
      expect.objectContaining({
        uid: 'same',
        score: 100,
        sharedMovieCount: 2,
        sharedGenres: ['Drama', 'Comedy'],
        sharedActors: ['Actor One', 'Actor Two'],
      }),
    ]);
  });
});

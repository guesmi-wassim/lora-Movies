import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { MatchingResponse } from '../../models/matching.model';
import { MatchingService } from '../../services/matching.service';
import { MatchingPage } from './matching.page';

describe('MatchingPage', () => {
  it('displays matching results without private profile fields', async () => {
    const response: MatchingResponse = {
      matches: [
        {
          uid: 'user-2',
          firstName: 'Nour',
          lastName: 'Movie',
          photoUrl: null,
          score: 82.5,
          sharedMovieCount: 3,
          sharedGenres: ['Drama'],
          sharedActors: ['Actor One'],
        },
      ],
      matchingEnabled: false,
      profileIncomplete: false,
      skippedProfiles: 0,
    };

    await TestBed.configureTestingModule({
      imports: [MatchingPage],
      providers: [
        provideRouter([]),
        {
          provide: MatchingService,
          useValue: { getMatches: vi.fn().mockResolvedValue(response) },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(MatchingPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Discover Your Movie Matches');
    expect(fixture.nativeElement.textContent).toContain('82.5%');
    expect(fixture.nativeElement.textContent).toContain('Vous pouvez découvrir les profils');
    expect(fixture.nativeElement.textContent).toContain('Ouvrir le profil public limité');
    expect(fixture.nativeElement.textContent).not.toContain('email');
  });
});

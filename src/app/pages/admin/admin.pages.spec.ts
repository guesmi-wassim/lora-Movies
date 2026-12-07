import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AdminService } from '../../services/admin.service';
import { AuthService } from '../../services/auth.service';
import { TmdbService } from '../../services/tmdb.service';
import { AdminDashboardPage } from './dashboard.page';
import { AdminMoviesPage } from './movies.page';
import { AdminUsersPage } from './users.page';

describe('Admin pages', () => {
  it('displays the dashboard statistics', async () => {
    const getDashboardStats = vi.fn().mockResolvedValue({ totalUsers: 5, totalMovies: 8, activeUsers: 4 });
    await TestBed.configureTestingModule({
      imports: [AdminDashboardPage],
      providers: [provideRouter([]), { provide: AdminService, useValue: { getDashboardStats } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminDashboardPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Utilisateurs inscrits');
    expect(fixture.nativeElement.textContent).toContain('Films dans Firestore');
    expect(fixture.nativeElement.textContent).toContain('5');
    expect(fixture.nativeElement.textContent).toContain('8');
  });

  it('adds a movie by TMDB ID and lists the saved movie', async () => {
    const movie = {
      movieId: 501,
      title: 'The Example',
      overview: 'A sample movie.',
      posterPath: null,
      backdropPath: null,
      releaseDate: '2025-01-01',
      voteAverage: 7.5,
    };
    const getMovies = vi.fn().mockResolvedValue([movie]);
    const addMovie = vi.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [AdminMoviesPage],
      providers: [
        provideRouter([]),
        { provide: AdminService, useValue: { getMovies, addMovie } },
        { provide: TmdbService, useValue: { imageUrl: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminMoviesPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const movieId = fixture.nativeElement.querySelector('[formControlName="movieId"]') as HTMLInputElement;
    movieId.value = '501';
    movieId.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('.admin-form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(addMovie).toHaveBeenCalledWith(501);
    expect(fixture.nativeElement.textContent).toContain('The Example');
    expect(fixture.nativeElement.textContent).toContain('Le film a été ajouté');
  });

  it('displays users and sends account status changes to the admin service', async () => {
    const user = {
      uid: 'user-2',
      firstName: 'Amina',
      lastName: 'Ben Ali',
      email: 'amina@example.com',
      role: 'user',
      isActive: true,
    };
    const getUsers = vi.fn().mockResolvedValue([user]);
    const setUserActive = vi.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [AdminUsersPage],
      providers: [
        provideRouter([]),
        { provide: AdminService, useValue: { getUsers, setUserActive } },
        { provide: AuthService, useValue: { getCurrentUser: () => ({ uid: 'admin-1' }) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminUsersPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const deactivateButton = fixture.nativeElement.querySelector('.admin-user button') as HTMLButtonElement;
    deactivateButton.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Amina Ben Ali');
    expect(fixture.nativeElement.textContent).toContain('amina@example.com');
    expect(setUserActive).toHaveBeenCalledWith('user-2', false);
    expect(fixture.nativeElement.textContent).toContain('Le compte a été désactivé');
  });
});

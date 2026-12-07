import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import type { MatchingResponse, MatchingResult } from '../../models/matching.model';
import { MatchingService } from '../../services/matching.service';

@Component({
  selector: 'app-matching',
  templateUrl: './matching.page.html',
  styleUrls: ['./matching.page.scss'],
  imports: [DecimalPipe, IonContent, IonHeader, IonToolbar, RouterLink],
})
export class MatchingPage implements OnInit {
  private readonly matchingService = inject(MatchingService);

  readonly response = signal<MatchingResponse | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly expandedUid = signal<string | null>(null);
  readonly failedPhotoUids = signal<string[]>([]);

  // Houni n7ammelou les profils w n7asbou les goûts elli yetcharkou.
  ngOnInit(): void {
    void this.loadMatches();
  }

  // Houni n3awdou njibou les résultats ken sar erreur wala user talab.
  async loadMatches(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      this.response.set(await this.matchingService.getMatches());
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de charger les correspondances.');
    } finally {
      this.loading.set(false);
    }
  }

  toggleSharedTaste(match: MatchingResult): void {
    this.expandedUid.update((uid) => (uid === match.uid ? null : match.uid));
  }

  markPhotoFailed(uid: string): void {
    this.failedPhotoUids.update((uids) => (uids.includes(uid) ? uids : [...uids, uid]));
  }

  getInitials(match: MatchingResult): string {
    return `${match.firstName.slice(0, 1)}${match.lastName.slice(0, 1)}`.toUpperCase();
  }
}

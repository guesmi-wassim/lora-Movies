import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import type { AdminDashboardStats } from '../../models/admin.model';
import { AdminService } from '../../services/admin.service';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./admin-shared.scss'],
  imports: [IonContent, IonHeader, IonToolbar, RouterLink],
})
export class AdminDashboardPage implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly stats = signal<AdminDashboardStats | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  // Houni nchargiw statistiques ki dashboard yebda.
  ngOnInit(): void {
    void this.loadStats();
  }

  // Houni njibou a3ded comptes, comptes actifs w films mel service idara.
  async loadStats(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      this.stats.set(await this.adminService.getDashboardStats());
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de charger les statistiques.');
    } finally {
      this.loading.set(false);
    }
  }
}

import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

import type { AdminUserSummary } from '../../models/admin.model';
import { AuthService } from '../../services/auth.service';
import { AdminService } from '../../services/admin.service';

@Component({
  selector: 'app-admin-users',
  templateUrl: './users.page.html',
  styleUrls: ['./admin-shared.scss'],
  imports: [IonContent, IonHeader, IonToolbar, RouterLink],
})
export class AdminUsersPage implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly authService = inject(AuthService);

  readonly users = signal<AdminUserSummary[]>([]);
  readonly loading = signal(false);
  readonly updatingUid = signal<string | null>(null);
  readonly currentUid = this.authService.getCurrentUser()?.uid ?? null;
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  // Houni nchargiw comptes bech l'admin ychouf etat kol wa7ed.
  ngOnInit(): void {
    void this.loadUsers();
  }

  // Houni njibou liste comptes men service idara.
  async loadUsers(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      this.users.set(await this.adminService.getUsers());
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Impossible de charger les utilisateurs.');
    } finally {
      this.loading.set(false);
    }
  }

  // Houni nbadlou etat compte fi Firestore w n7addthou liste.
  async setUserActive(user: AdminUserSummary): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.updatingUid.set(user.uid);
    try {
      await this.adminService.setUserActive(user.uid, !user.isActive);
      this.users.update((items) =>
        items.map((item) => (item.uid === user.uid ? { ...item, isActive: !user.isActive } : item)),
      );
      this.successMessage.set(user.isActive ? 'Le compte a été désactivé.' : 'Le compte a été réactivé.');
    } catch (error: unknown) {
      this.errorMessage.set(error instanceof Error ? error.message : "Impossible de modifier l'état du compte.");
    } finally {
      this.updatingUid.set(null);
    }
  }
}

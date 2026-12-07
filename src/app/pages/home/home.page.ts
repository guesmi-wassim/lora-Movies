import { RouterLink } from '@angular/router';
import { Component } from '@angular/core';
import { IonContent, IonHeader, IonToolbar } from '@ionic/angular/standalone';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [IonContent, IonHeader, IonToolbar, RouterLink],
})
export class HomePage {}

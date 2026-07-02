import { Component } from '@angular/core';
import { RouterOutlet, RouterModule, Router, NavigationEnd } from '@angular/router';
import { NavbarComponent } from './shared/navbar/navbar.component';
import { FooterComponent } from './shared/footer/footer.component';
import { CommonModule } from '@angular/common';
import { filter } from 'rxjs/operators';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterModule, NavbarComponent, FooterComponent, CommonModule],
  template: `
    <ng-container *ngIf="!isBuilderRoute">
      <app-navbar></app-navbar>
    </ng-container>
    <main>
      <router-outlet></router-outlet>
    </main>
    <ng-container *ngIf="!isBuilderRoute">
      <app-footer></app-footer>
    </ng-container>
  `,
  styles: [`main { min-height: 100vh; }`]
})
export class AppComponent {
  isBuilderRoute = false;

  constructor(private router: Router) {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.isBuilderRoute = e.urlAfterRedirects.startsWith('/builder');
      });
  }
}
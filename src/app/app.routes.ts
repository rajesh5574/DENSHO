import { Routes } from '@angular/router';

export const routes: Routes = [
  // ── WEBSITE ROUTES ──
  {
    path: '',
    loadComponent: () =>
      import('./website/landing/landing.component').then(
        (m) => m.LandingComponent
      ),
  },
  {
    path: 'features',
    loadComponent: () =>
      import('./website/features/features.component').then(
        (m) => m.FeaturesComponent
      ),
  },
  {
    path: 'how-it-works',
    loadComponent: () =>
      import('./website/how-it-works/how-it-works.component').then(
        (m) => m.HowItWorksComponent
      ),
  },
  {
    path: 'docs',
    loadComponent: () =>
      import('./website/docs/docs.component').then(
        (m) => m.DocsComponent
      ),
  },
  {
    path: 'download',
    loadComponent: () =>
      import('./website/download/download.component').then(
        (m) => m.DownloadComponent
      ),
  },

  // ── BUILDER ROUTES ──
  {
    path: 'builder',
    loadComponent: () =>
      import('./builder/builder-home/builder-home.component').then(
        (m) => m.BuilderHomeComponent
      ),
  },
  {
    path: 'builder/url',
    loadComponent: () =>
      import('./builder/url-mode/url-mode.component').then(
        (m) => m.UrlModeComponent
      ),
  },
  {
    path: 'builder/folder',
    loadComponent: () =>
      import('./builder/folder-mode/folder-mode.component').then(
        (m) => m.FolderModeComponent
      ),
  },

  // ── FALLBACK ──
  {
    path: '**',
    redirectTo: '',
  },
];
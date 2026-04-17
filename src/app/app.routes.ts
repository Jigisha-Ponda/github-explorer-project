import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'search',
    loadComponent: () =>
      import('./components/search-component/search-component').then((m) => m.SearchComponent),
  },
  {
    path: 'user/:username',
    loadComponent: () => import('./components/user-component/user-component').then((m) => m.UserComponent),
  },
  {
    path: 'user/:username/repo/:reponame',
    loadComponent: () =>
      import('./components/repo-detail-component/repo-detail-component').then(
        (m) => m.RepoDetailComponent
      ),
  },
  {
    path: 'favorites',
    loadComponent: () =>
      import('./components/favourite-component/favourite-component').then((m) => m.FavouriteComponent),
  },
  { path: '', redirectTo: 'search', pathMatch: 'full' },
];

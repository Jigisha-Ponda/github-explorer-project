import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { GithubService } from '../../services/github-service';
import { FavoriteUser, FavoritesService } from '../../services/favorites-service';

type RepoSort = 'stars' | 'forks' | 'updated';

type MessageVariant = 'warning' | 'danger' | 'success';

interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  updated_at: string;
  html_url: string;
}

@Component({
  selector: 'app-user-component',
  imports: [CommonModule, RouterLink, ReactiveFormsModule],
  templateUrl: './user-component.html',
  styleUrl: './user-component.css',
})
export class UserComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly githubService = inject(GithubService);
  private readonly favoritesService = inject(FavoritesService);
  private readonly destroyRef = inject(DestroyRef);

  username = '';
  user: any | null = null;

  repos: GithubRepo[] = [];
  sortedRepos: GithubRepo[] = [];

  sortControl = new FormControl<RepoSort>('updated', { nonNullable: true });
  favorite = false;

  loading = false;
  message = '';
  messageVariant: MessageVariant = 'warning';

  ngOnInit() {
    this.favoritesService.favorites$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.updateFavoriteStatus();
      });

    this.sortControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.applySort();
    });

    this.route.paramMap
      .pipe(
        map((params) => (params.get('username') || '').trim()),
        tap((username) => {
          this.username = username;
          this.user = null;
          this.repos = [];
          this.sortedRepos = [];
          this.message = '';
          this.updateFavoriteStatus();
        }),
        tap(() => {
          this.loading = true;
        }),
        switchMap((username) => {
          if (!username) return of(null);

          return forkJoin({
            user: this.githubService.getUserDetails(username),
            repos: this.githubService.getUserRepos(username),
          }).pipe(
            catchError((error) => {
              this.messageVariant = 'danger';
              this.message = 'Something went wrong. Please try again.';

              if (error?.status === 404) {
                this.messageVariant = 'warning';
                this.message = 'User not found.';
              }

              if (error?.status === 403 && typeof error?.error?.message === 'string') {
                if (error.error.message.toLowerCase().includes('rate limit')) {
                  this.messageVariant = 'warning';
                  this.message =
                    'GitHub API rate limit exceeded. Add a token in “API token” settings on Search, then try again.';
                }
              }

              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        this.loading = false;
        if (!res) return;

        this.user = res.user;
        this.repos = (res.repos || []) as GithubRepo[];
        this.applySort();
        this.updateFavoriteStatus();
      });
  }

  trackRepoById(_: number, repo: GithubRepo) {
    return repo.id;
  }

  openRepo(repoName: string) {
    if (!this.username || !repoName) return;
    this.router.navigate(['/user', this.username, 'repo', repoName], { queryParamsHandling: 'preserve' });
  }

  private applySort() {
    const sort = this.sortControl.value;
    const repos = [...this.repos];

    const getUpdatedTime = (repo: GithubRepo) => {
      const time = Date.parse(repo.updated_at);
      return Number.isFinite(time) ? time : 0;
    };

    repos.sort((a, b) => {
      if (sort === 'stars') {
        const diff = (b.stargazers_count || 0) - (a.stargazers_count || 0);
        if (diff !== 0) return diff;
      }

      if (sort === 'forks') {
        const diff = (b.forks_count || 0) - (a.forks_count || 0);
        if (diff !== 0) return diff;
      }

      if (sort === 'updated') {
        const diff = getUpdatedTime(b) - getUpdatedTime(a);
        if (diff !== 0) return diff;
      }

      return a.name.localeCompare(b.name);
    });

    this.sortedRepos = repos;
  }

  toggleFavorite() {
    if (!this.user) return;

    const fav: FavoriteUser = {
      login: this.user.login,
      avatar_url: this.user.avatar_url,
      html_url: this.user.html_url,
      name: this.user.name ?? null,
    };

    this.favoritesService.toggle(fav);
    this.updateFavoriteStatus();
  }

  private updateFavoriteStatus() {
    this.favorite = !!this.username && this.favoritesService.isFavorite(this.username);
  }

}

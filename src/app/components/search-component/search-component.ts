import { Component, DestroyRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GithubService } from '../../services/github-service';
import { FavoritesService, FavoriteUser } from '../../services/favorites-service';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  of,
  Subject,
  switchMap,
  tap,
} from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-search-component',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './search-component.html',
  styleUrl: './search-component.css',
})
export class SearchComponent implements OnInit {
  searchControl = new FormControl('', { nonNullable: true });
  tokenControl = new FormControl('', { nonNullable: true });
  users: any[] = [];
  totalCount = 0;
  cappedTotalCount = 0;
  message = '';
  messageVariant: 'warning' | 'danger' | 'success' = 'warning';
  loading = false;
  readonly perPage = 10;
  currentPage = 1;
  totalPages = 0;
  pageItems: Array<number | 'ellipsis'> = [];
  private readonly maxTotalCount = 1000; // GitHub Search API returns up to 1000 results
  private readonly userDetailsCache = new Map<string, any>();
  showTokenSettings = false;
  tokenSet = false;
  favoriteLogins = new Set<string>();
  private query = '';
  private usersVersion = 0;
  private readonly loadTrigger$ = new Subject<void>();

  constructor(
    private githubService: GithubService,
    private favoritesService: FavoritesService,
    private router: Router,
    private route: ActivatedRoute,
    private destroyRef: DestroyRef
  ) { }

  clearSearch() {
    this.searchControl.setValue('');
    this.syncUrl();
  }

 private getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;

  const ls: any = window.localStorage;
  if (!ls) return null;
  if (typeof ls.getItem !== 'function') return null;
  if (typeof ls.setItem !== 'function') return null;
  if (typeof ls.removeItem !== 'function') return null;

  return ls as Storage;
}

  private refreshTokenStatus() {
    const ls = this.getLocalStorage();
    this.tokenSet = !!ls?.getItem('GITHUB_TOKEN')?.trim();
  }

  saveToken() {
    const token = this.tokenControl.value.trim();
    if (!token) return;

    const ls = this.getLocalStorage();
    if (!ls) {
      this.messageVariant = 'danger';
      this.message = 'localStorage is not available in this environment/browser.';
      return;
    }

    ls.setItem('GITHUB_TOKEN', token);
    this.tokenControl.setValue('');
    this.tokenSet = true;

    this.messageVariant = 'success';
    this.message = 'GitHub token saved for this browser.';
  }

  removeToken() {
    const ls = this.getLocalStorage();
    if (!ls || typeof ls.removeItem !== 'function') {
      this.messageVariant = 'danger';
      this.message = 'localStorage is not available in this environment/browser.';
      return;
    }

    ls.removeItem('GITHUB_TOKEN');
    this.tokenSet = false;

    this.messageVariant = 'success';
    this.message = 'GitHub token removed from this browser.';
  }

  ngOnInit() {
    this.refreshTokenStatus();

    this.favoritesService.favorites$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((favorites) => {
        this.favoriteLogins = new Set(favorites.map((u) => u.login.toLowerCase()));
      });

    this.loadTrigger$
      .pipe(
        tap(() => {
          if (!this.query) return;
          this.loading = true;
          this.message = '';
        }),
        filter(() => !!this.query),
        switchMap(() =>
          this.githubService.searchUsers(this.query, this.currentPage, this.perPage).pipe(
            catchError(() => {
              this.loading = false;
              this.messageVariant = 'danger';
              this.message = 'Something went wrong. Please try again.';
              return of(null);
            })
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res: any) => {
        this.loading = false;

        if (!res) return;

        this.totalCount = typeof res.total_count === 'number' ? res.total_count : 0;
        this.cappedTotalCount = Math.min(this.totalCount, this.maxTotalCount);
        this.totalPages = this.cappedTotalCount > 0 ? Math.ceil(this.cappedTotalCount / this.perPage) : 0;
        this.pageItems = this.computePageItems();
        this.syncUrl();

        if (res.items?.length > 0) {
          this.message = '';
          const version = ++this.usersVersion;
          this.users = res.items.map((user: any) => ({
            ...user,
            detailsStatus: 'loading' as const,
            detailsError: '' as string,
          }));

          // OPTIONAL: Fetch extra details (followers, bio, etc.)
          this.users.forEach((user) => {
            const cached = this.userDetailsCache.get(user.login);
            if (cached) {
              user.details = cached;
              user.detailsStatus = 'loaded';
              return;
            }

            this.githubService
              .getUserDetails(user.login)
              .pipe(
                catchError((error) => {
                  if (this.usersVersion !== version) return of(null);

                  user.detailsStatus = 'error';
                  user.detailsError = 'Profile unavailable.';

                  if (error?.status === 403 && typeof error?.error?.message === 'string') {
                    if (error.error.message.toLowerCase().includes('rate limit')) {
                      this.messageVariant = 'warning';
                      this.message =
                        'GitHub API rate limit exceeded. Add a token in “API token” settings, then try again.';
                      user.detailsError = 'Rate limited (try later).';
                    }
                  }

                  return of(null);
                })
              )
              .subscribe((detail) => {
                if (this.usersVersion !== version) return;
                if (detail) {
                  user.details = detail;
                  user.detailsStatus = 'loaded';
                  user.detailsError = '';
                  this.userDetailsCache.set(user.login, detail);
                }
              });
          });
        } else {
          this.users = [];
          this.messageVariant = 'warning';
          this.message = 'User not found.';
        }
      });

    // Subscribe after loadTrigger$ pipeline so initial URL params can trigger a load.
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const q = (params.get('q') || '').trim();
        const pageParam = params.get('page');
        const page = pageParam ? Number(pageParam) : 1;
        const nextPage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;

        const queryChanged = q !== this.query;
        const pageChanged = nextPage !== this.currentPage;

        if (!queryChanged && !pageChanged) return;

        this.query = q;
        this.currentPage = nextPage;

        // Keep input in sync without re-triggering valueChanges.
        if (this.searchControl.value !== q) {
          this.searchControl.setValue(q, { emitEvent: false });
        }

        if (!q) {
          this.resetResults();
          return;
        }

        this.loadTrigger$.next();
      });

    this.searchControl.valueChanges.pipe(
      debounceTime(400),
      map((value) => value.trim()),
      distinctUntilChanged(),
      tap((value) => {
        if (!value) {
          this.resetResults();
          this.syncUrl();
        }
      }),
      filter((value) => value.length > 0),
      tap(() => {
        this.currentPage = 1;
      }),
      tap((value) => {
        this.query = value;
        this.syncUrl();
        this.loadTrigger$.next();
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe();
  }

  private resetResults() {
    this.query = '';
    this.currentPage = 1;
    this.totalCount = 0;
    this.cappedTotalCount = 0;
    this.totalPages = 0;
    this.pageItems = [];
    this.users = [];
    this.message = '';
    this.loading = false;
    this.usersVersion += 1;
  }

  goToPage(page: number, event?: Event) {
    event?.preventDefault();
    event?.stopPropagation();

    if (!this.totalPages) return;
    const next = Math.min(this.totalPages, Math.max(1, page));
    if (next === this.currentPage) return;

    this.currentPage = next;
    this.pageItems = this.computePageItems();
    this.syncUrl();
    this.loadTrigger$.next();
  }

  isPageNumber(item: number | 'ellipsis'): item is number {
    return typeof item === 'number';
  }

  private computePageItems(): Array<number | 'ellipsis'> {
    const total = this.totalPages;
    if (!total) return [];

    // Keep the control compact but predictable.
    // Examples:
    // 1 2 3 4 5
    // 1 2 3 4 … 10
    // 1 … 4 5 6 … 10
    // 1 … 7 8 9 10
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }

    const items: Array<number | 'ellipsis'> = [1];

    let start = Math.max(2, this.currentPage - 1);
    let end = Math.min(total - 1, this.currentPage + 1);

    if (this.currentPage <= 3) {
      start = 2;
      end = 4;
    } else if (this.currentPage >= total - 2) {
      start = total - 3;
      end = total - 1;
    }

    if (start > 2) items.push('ellipsis');
    for (let p = start; p <= end; p += 1) items.push(p);
    if (end < total - 1) items.push('ellipsis');

    items.push(total);
    return items;
  }

  private syncUrl() {
    // Keep `/search` navigations "sticky" so Back from other routes restores query + page.
    // Use `replaceUrl` so typing doesn't spam browser history.
    const q = this.query?.trim();
    const page = this.currentPage;

    const queryParams: Record<string, any> = {
      q: q ? q : null,
      page: q && page > 1 ? page : null,
    };

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  isFavorite(login: string) {
    return this.favoriteLogins.has((login || '').toLowerCase());
  }

  toggleFavorite(user: any, event?: Event) {
    event?.preventDefault();
    event?.stopPropagation();

    const fav: FavoriteUser = {
      login: user?.login,
      avatar_url: user?.avatar_url,
      html_url: user?.html_url,
      name: user?.details?.name ?? null,
    };

    this.favoritesService.toggle(fav);
  }
}

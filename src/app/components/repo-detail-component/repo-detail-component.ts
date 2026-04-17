import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { GithubService } from '../../services/github-service';

type MessageVariant = 'warning' | 'danger' | 'success';

interface GithubRepoDetail {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  open_issues_count?: number;
  watchers_count?: number;
  default_branch?: string;
  license?: { spdx_id?: string; name?: string } | null;
  updated_at: string;
  created_at?: string;
  pushed_at?: string;
  visibility?: string;
  private?: boolean;
  archived?: boolean;
  disabled?: boolean;
}

@Component({
  selector: 'app-repo-detail-component',
  imports: [CommonModule, RouterLink],
  templateUrl: './repo-detail-component.html',
  styleUrl: './repo-detail-component.css',
})
export class RepoDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly githubService = inject(GithubService);
  private readonly destroyRef = inject(DestroyRef);

  username = '';
  repoName = '';
  repo: GithubRepoDetail | null = null;

  loading = false;
  message = '';
  messageVariant: MessageVariant = 'warning';

  ngOnInit() {
    this.route.paramMap
      .pipe(
        map((params) => {
          const username = (params.get('username') || '').trim();
          const repoName = (params.get('reponame') || '').trim();
          return { username, repoName };
        }),
        tap(({ username, repoName }) => {
          this.username = username;
          this.repoName = repoName;
          this.repo = null;
          this.message = '';
        }),
        tap(() => {
          this.loading = true;
        }),
        switchMap(({ username, repoName }) => {
          if (!username || !repoName) return of(null);

          return this.githubService.getRepoDetail(username, repoName).pipe(
            catchError((error) => {
              this.messageVariant = 'danger';
              this.message = 'Something went wrong. Please try again.';

              if (error?.status === 404) {
                this.messageVariant = 'warning';
                this.message = 'Repository not found.';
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
      .subscribe((repo) => {
        this.loading = false;
        if (!repo) return;
        this.repo = repo as GithubRepoDetail;
      });
  }
}

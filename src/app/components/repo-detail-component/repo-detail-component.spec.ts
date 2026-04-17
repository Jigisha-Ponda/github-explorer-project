import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { RepoDetailComponent } from './repo-detail-component';
import { GithubService } from '../../services/github-service';

describe('RepoDetailComponent', () => {
  let component: RepoDetailComponent;
  let fixture: ComponentFixture<RepoDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RepoDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ username: 'octocat', reponame: 'hello' })),
          },
        },
        {
          provide: GithubService,
          useValue: {
            getRepoDetail: () =>
              of({
                id: 1,
                name: 'hello',
                full_name: 'octocat/hello',
                description: 'Test repo',
                html_url: 'https://github.com/octocat/hello',
                homepage: null,
                language: 'TypeScript',
                topics: ['demo'],
                stargazers_count: 5,
                forks_count: 2,
                open_issues_count: 0,
                default_branch: 'main',
                license: { spdx_id: 'MIT', name: 'MIT License' },
                updated_at: '2024-01-01T00:00:00Z',
              }),
          },
        },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(RepoDetailComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

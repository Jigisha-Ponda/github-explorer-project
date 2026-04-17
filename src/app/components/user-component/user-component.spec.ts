import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { UserComponent } from './user-component';
import { GithubService } from '../../services/github-service';

describe('UserComponent', () => {
  let component: UserComponent;
  let fixture: ComponentFixture<UserComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ username: 'octocat' })),
          },
        },
        {
          provide: GithubService,
          useValue: {
            getUserDetails: () =>
              of({
                login: 'octocat',
                name: 'The Octocat',
                avatar_url: 'https://avatars.githubusercontent.com/u/583231?v=4',
                public_repos: 1,
                followers: 0,
                following: 0,
                bio: '',
                html_url: 'https://github.com/octocat',
              }),
            getUserRepos: () =>
              of([
                {
                  id: 1,
                  name: 'hello',
                  full_name: 'octocat/hello',
                  description: 'Test repo',
                  stargazers_count: 5,
                  forks_count: 2,
                  language: 'TypeScript',
                  updated_at: '2024-01-01T00:00:00Z',
                  html_url: 'https://github.com/octocat/hello',
                },
              ]),
          },
        },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(UserComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

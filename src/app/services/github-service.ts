import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class GithubService {
  private baseUrl = 'https://api.github.com';
  constructor(private http: HttpClient) { }

  private getLocalStorage(): Storage | null {
    if (typeof window === 'undefined') return null;

    const ls: any = window.localStorage;
    if (!ls) return null;
    if (typeof ls.getItem !== 'function') return null;

    return ls as Storage;
  }

  private getHttpOptions() {
    const token = this.getLocalStorage()?.getItem('GITHUB_TOKEN')?.trim();
    if (!token) return {};

    return {
      headers: new HttpHeaders({
        Authorization: `Bearer ${token}`,
      }),
    };
  }

  searchUsers(query: string, page = 1, perPage = 10) {
    const encodedQuery = encodeURIComponent(query);
    return this.http.get<any>(
      `${this.baseUrl}/search/users?q=${encodedQuery}&per_page=${perPage}&page=${page}`,
      this.getHttpOptions()
    );
  }

  getUserDetails(username: string) {
    return this.http.get<any>(`${this.baseUrl}/users/${username}`, this.getHttpOptions());
  }

  getUserRepos(username: string) {
    return this.http.get<any[]>(
      `${this.baseUrl}/users/${username}/repos?per_page=100&type=owner&sort=updated&direction=desc`,
      this.getHttpOptions()
    );
  }

  getRepoDetail(username: string, repoName: string) {
    const owner = encodeURIComponent(username);
    const repo = encodeURIComponent(repoName);
    return this.http.get<any>(`${this.baseUrl}/repos/${owner}/${repo}`, this.getHttpOptions());
  }
}

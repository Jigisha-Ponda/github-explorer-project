import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface FavoriteUser {
  login: string;
  avatar_url: string;
  html_url?: string;
  name?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class FavoritesService {
  private readonly storageKey = 'FAVORITE_USERS';
  private readonly favoritesSubject = new BehaviorSubject<FavoriteUser[]>(this.readFromStorage());
  readonly favorites$ = this.favoritesSubject.asObservable();

  private getLocalStorage(): Storage | null {
    if (typeof window === 'undefined') return null;

    const ls: any = window.localStorage;
    if (!ls) return null;
    if (typeof ls.getItem !== 'function') return null;
    if (typeof ls.setItem !== 'function') return null;
    if (typeof ls.removeItem !== 'function') return null;

    return ls as Storage;
  }

  private readFromStorage(): FavoriteUser[] {
    const ls = this.getLocalStorage();
    if (!ls) return [];

    try {
      const raw = ls.getItem(this.storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      return parsed
        .filter((item) => item && typeof item.login === 'string' && typeof item.avatar_url === 'string')
        .map((item) => ({
          login: String(item.login),
          avatar_url: String(item.avatar_url),
          html_url: typeof item.html_url === 'string' ? item.html_url : undefined,
          name: typeof item.name === 'string' ? item.name : item.name === null ? null : undefined,
        }));
    } catch {
      return [];
    }
  }

  private writeToStorage(favorites: FavoriteUser[]) {
    const ls = this.getLocalStorage();
    if (!ls) return;

    try {
      ls.setItem(this.storageKey, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota / serialization errors
    }
  }

  getAll(): FavoriteUser[] {
    return this.favoritesSubject.value;
  }

  isFavorite(login: string): boolean {
    const normalized = (login || '').trim().toLowerCase();
    if (!normalized) return false;
    return this.favoritesSubject.value.some((u) => u.login.toLowerCase() === normalized);
  }

  add(user: FavoriteUser) {
    const login = (user?.login || '').trim();
    const avatar = (user?.avatar_url || '').trim();
    if (!login || !avatar) return;

    const current = this.favoritesSubject.value;
    if (current.some((u) => u.login.toLowerCase() === login.toLowerCase())) return;

    const next = [...current, { ...user, login, avatar_url: avatar }].sort((a, b) =>
      a.login.localeCompare(b.login)
    );
    this.favoritesSubject.next(next);
    this.writeToStorage(next);
  }

  remove(login: string) {
    const normalized = (login || '').trim().toLowerCase();
    if (!normalized) return;

    const current = this.favoritesSubject.value;
    const next = current.filter((u) => u.login.toLowerCase() !== normalized);
    if (next.length === current.length) return;

    this.favoritesSubject.next(next);
    this.writeToStorage(next);
  }

  toggle(user: FavoriteUser) {
    if (this.isFavorite(user.login)) {
      this.remove(user.login);
    } else {
      this.add(user);
    }
  }
}


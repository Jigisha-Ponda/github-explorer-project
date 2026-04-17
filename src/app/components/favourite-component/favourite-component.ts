import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FavoriteUser, FavoritesService } from '../../services/favorites-service';

@Component({
  selector: 'app-favourite-component',
  imports: [CommonModule, RouterLink],
  templateUrl: './favourite-component.html',
  styleUrl: './favourite-component.css',
})
export class FavouriteComponent implements OnInit {
  private readonly favoritesService = inject(FavoritesService);
  private readonly destroyRef = inject(DestroyRef);

  favorites: FavoriteUser[] = [];

  ngOnInit() {
    this.favoritesService.favorites$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((favorites) => {
        this.favorites = favorites;
      });
  }

  remove(login: string, event?: Event) {
    event?.preventDefault();
    event?.stopPropagation();
    this.favoritesService.remove(login);
  }

}

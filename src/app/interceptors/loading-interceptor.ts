import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LoadingService } from '../services/loading-service';

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const loadingService = inject(LoadingService);

  // Avoid flashing the indicator for local/static files (if any are requested via HttpClient).
  if (req.url.startsWith('assets/') || req.url.includes('/assets/')) {
    return next(req);
  }

  loadingService.start();
  return next(req).pipe(finalize(() => loadingService.stop()));
};


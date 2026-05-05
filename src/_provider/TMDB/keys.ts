// TMDB API keys - safe for client-only browser extensions per TMDB policy
// v4 read token for read operations (search, details, config)
// v3 API key for write operations (rating, watchlist) with session_id

export const TMDB_V4_READ_TOKEN =
  'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI3ZjE2Mzc5ZDkyMTA1MDg1NDhmMGY5ODUyOGM4NDIyNyIsIm5iZiI6MTc2OTExMDI5NC4wMjIsInN1YiI6IjY5NzI3YjE2OTJiYWIyNjFhN2UzZDIzNCIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ._-ICUPYDyl49pwruFHagTBgq3zxRLiVf1_vOsAoor_Q';

export const TMDB_V3_API_KEY = '7f16379d9210508548f0f98528c84227';

export const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
export const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export function imageUrl(path: string | null, size = 'w500'): string {
  if (!path) return '';
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

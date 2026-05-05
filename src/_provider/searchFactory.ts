import { search as tmdbSearch } from './TMDB/search';
import { contentType } from './definitions';

export function search(
  keyword,
  type: contentType,
  options = {},
  sync = false,
  syncMode = '',
) {
  return tmdbSearch(keyword, type, options, sync);
}

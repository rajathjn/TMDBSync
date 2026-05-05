import { MetaOverview as TmdbMeta } from './TMDB/metaOverview';

export function getOverview(url, type, syncMode = '') {
  return new TmdbMeta(url);
}

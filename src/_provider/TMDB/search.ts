import { searchResult, contentType } from '../definitions';
import { tmdbRead } from './helper';
import { imageUrl } from './keys';

export async function search(
  keyword: string,
  type: contentType,
  options: Record<string, any> = {},
  sync = false,
): Promise<searchResult[]> {
  if (!keyword || !keyword.trim()) return [];

  const params: Record<string, string> = {
    query: keyword.trim(),
    include_adult: 'false',
    language: 'en-US',
    page: '1',
  };

  let endpoint = '/search/multi';

  // If we know the type, use specific search for better results
  if (type === 'movie') {
    endpoint = '/search/movie';
  } else if (type === 'tv') {
    endpoint = '/search/tv';
  }

  const data = await tmdbRead(endpoint, params);

  const results: searchResult[] = [];
  for (const item of data.results || []) {
    // Skip person results from multi search
    if (item.media_type === 'person') continue;

    const mediaType = item.media_type || type;
    const isMovie = mediaType === 'movie';

    const title = isMovie
      ? item.title || item.original_title || ''
      : item.name || item.original_name || '';

    const year = isMovie
      ? (item.release_date || '').substring(0, 4)
      : (item.first_air_date || '').substring(0, 4);

    const altNames: string[] = [];
    if (isMovie && item.original_title && item.original_title !== title) {
      altNames.push(item.original_title);
    }
    if (!isMovie && item.original_name && item.original_name !== title) {
      altNames.push(item.original_name);
    }

    results.push({
      id: item.id,
      name: title,
      altNames,
      url: `https://www.themoviedb.org/${mediaType}/${item.id}`,
      syncUrl: () => Promise.resolve(null),
      image: imageUrl(item.poster_path, 'w185'),
      imageLarge: imageUrl(item.poster_path, 'w500'),
      imageBanner: item.backdrop_path ? imageUrl(item.backdrop_path, 'w780') : undefined,
      media_type: mediaType,
      isNovel: false,
      score: item.vote_average ? String(item.vote_average.toFixed(1)) : '',
      year,
      totalEp: isMovie ? 1 : undefined,
    });
  }

  return results;
}

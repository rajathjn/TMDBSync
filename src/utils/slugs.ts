export type Path = {
  type: 'movie' | 'tv';
  slug: string;
};

type slugObject = {
  path?: Path;
  url: string;
};

const tmdbRegex = /^https:\/\/(?:www\.)?themoviedb\.org\/(movie|tv)\/(\d+)(?:[-\/]|$)/;
const tmdbInternalRegex = /^tmdb:(movie|tv)\/(\d+)/;

export function urlToSlug(url: string): slugObject {
  const obj: slugObject = {
    url,
  };

  const tmdbMatch = url.match(tmdbRegex);
  if (tmdbMatch) {
    obj.path = {
      type: tmdbMatch[1] as 'movie' | 'tv',
      slug: tmdbMatch[2],
    };
    return obj;
  }

  const tmdbIntMatch = url.match(tmdbInternalRegex);
  if (tmdbIntMatch) {
    obj.path = {
      type: tmdbIntMatch[1] as 'movie' | 'tv',
      slug: tmdbIntMatch[2],
    };
    return obj;
  }

  return obj;
}

export function pathToUrl(path: Path): string {
  return `https://www.themoviedb.org/${path.type}/${path.slug}`;
}

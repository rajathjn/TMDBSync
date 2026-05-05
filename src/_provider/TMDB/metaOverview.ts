import { MetaOverviewAbstract, Overview } from '../metaOverviewAbstract';
import { tmdbRead } from './helper';
import { imageUrl } from './keys';

export class MetaOverview extends MetaOverviewAbstract {
  protected readonly type: 'movie' | 'tv';

  private tmdbId: number;

  constructor(url: string) {
    super(url);

    const match = url.match(/(?:themoviedb\.org|tmdb:)\/(movie|tv)\/(\d+)/);
    if (match) {
      this.type = match[1] as 'movie' | 'tv';
      this.tmdbId = parseInt(match[2]);
    } else {
      this.type = 'movie';
      this.tmdbId = 0;
    }
  }

  protected async _init() {
    const data = await tmdbRead(`/${this.type}/${this.tmdbId}`, {
      language: 'en-US',
      append_to_response: 'credits,recommendations,similar',
    });

    const isMovie = this.type === 'movie';
    const title = isMovie
      ? data.title || data.original_title
      : data.name || data.original_name;

    this.meta.title = title;
    this.meta.image = imageUrl(data.poster_path, 'w300');
    this.meta.imageLarge = imageUrl(data.poster_path, 'w500');
    this.meta.imageBanner = data.backdrop_path ? imageUrl(data.backdrop_path, 'w1280') : undefined;
    this.meta.description = data.overview || '';

    // Alternative titles
    const altTitles: string[] = [];
    const originalTitle = isMovie ? data.original_title : data.original_name;
    if (originalTitle && originalTitle !== title) {
      altTitles.push(originalTitle);
    }
    if (data.tagline) altTitles.push(data.tagline);
    this.meta.alternativeTitle = altTitles;

    // Characters (from credits)
    if (data.credits?.cast) {
      this.meta.characters = data.credits.cast.slice(0, 10).map((c: any) => ({
        img: imageUrl(c.profile_path, 'w185'),
        name: c.name,
        url: `https://www.themoviedb.org/person/${c.id}`,
        subtext: c.character,
      }));
    }

    // Statistics
    this.meta.statistics = [];
    if (data.vote_average) {
      this.meta.statistics.push({
        title: 'Rating',
        body: `${data.vote_average.toFixed(1)} (${data.vote_count} votes)`,
      });
    }
    if (data.popularity) {
      this.meta.statistics.push({
        title: 'Popularity',
        body: String(Math.round(data.popularity)),
      });
    }
    if (data.revenue) {
      this.meta.statistics.push({
        title: 'Revenue',
        body: `$${(data.revenue / 1_000_000).toFixed(1)}M`,
      });
    }

    // Info
    this.meta.info = [];
    if (isMovie) {
      if (data.release_date) {
        this.meta.info.push({ title: 'Release Date', body: [{ text: data.release_date }] });
      }
      if (data.runtime) {
        this.meta.info.push({
          title: 'Runtime',
          body: [{ text: `${data.runtime} min` }],
        });
      }
    } else {
      if (data.first_air_date) {
        this.meta.info.push({ title: 'First Air Date', body: [{ text: data.first_air_date }] });
      }
      if (data.number_of_seasons) {
        this.meta.info.push({
          title: 'Seasons',
          body: [{ text: `${data.number_of_seasons} seasons, ${data.number_of_episodes || 0} episodes` }],
        });
      }
      if (data.status) {
        this.meta.info.push({ title: 'Status', body: [{ text: data.status }] });
      }
    }

    if (data.genres?.length) {
      this.meta.info.push({
        title: 'Genres',
        body: data.genres.map((g: any) => ({ text: g.name })),
      });
    }

    if (data.production_companies?.length) {
      this.meta.info.push({
        title: 'Studios',
        body: data.production_companies.map((c: any) => ({ text: c.name })),
      });
    }

    // No opening/ending songs for movies/TV
    this.meta.openingSongs = [];
    this.meta.endingSongs = [];

    // Related (similar)
    this.meta.related = [];
    if (data.similar?.results?.length) {
      this.meta.related.push({
        type: 'Similar',
        links: data.similar.results.slice(0, 10).map((s: any) => ({
          url: `https://www.themoviedb.org/${this.type}/${s.id}`,
          title: isMovie ? (s.title || s.original_title) : (s.name || s.original_name),
          type: this.type as any,
          id: `tmdb:${s.id}`,
        })),
      });
    }

    // Recommendations
    if (data.recommendations?.results?.length) {
      this.meta.recommendations = data.recommendations.results.slice(0, 10).map((r: any) => ({
        entry: {
          title: isMovie ? (r.title || r.original_title) : (r.name || r.original_name),
          url: `https://www.themoviedb.org/${this.type}/${r.id}`,
          image: imageUrl(r.poster_path, 'w185'),
        },
      }));
    }
  }
}

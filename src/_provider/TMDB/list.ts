import { ListAbstract, listElement } from '../listAbstract';
import { tmdbRead, getAccountId, isAuthenticated } from './helper';
import { imageUrl } from './keys';
import * as definitions from '../definitions';

export class UserList extends ListAbstract {
  authenticationUrl = 'https://www.themoviedb.org/settings/api';

  name = 'TMDB';

  private page = 1;

  private totalPages = 1;

  private accountId: number | null = null;

  constructor(
    status: number = 1,
    listType: definitions.contentType = 'movie',
    sort: string = 'default',
  ) {
    super(status, listType as any, sort);
  }

  async getUserObject() {
    const username = api.settings.get('tmdbUsername') || '';
    const accountId = api.settings.get('tmdbAccountId') || 0;
    return {
      username: username || 'TMDB User',
      picture: '',
      href: `https://www.themoviedb.org/u/${username}`,
    };
  }

  _getSortingOptions() {
    return [
      { icon: 'sort_by_alpha', title: 'Title', value: 'title', asc: true },
      { icon: 'star', title: 'Rating', value: 'rating' },
      { icon: 'calendar_today', title: 'Release Date', value: 'release_date' },
    ];
  }

  async getPart(): Promise<listElement[]> {
    if (!(await isAuthenticated())) {
      this.done = true;
      return [];
    }

    this.accountId = await getAccountId();
    if (!this.accountId) {
      this.done = true;
      return [];
    }

    const endpoint = this.getEndpoint();
    const sortBy = this.getSortBy();

    const data = await tmdbRead(endpoint, {
      language: 'en-US',
      page: String(this.page),
      ...(sortBy ? { sort_by: sortBy } : {}),
    });

    this.totalPages = data.total_pages || 1;

    const items: listElement[] = [];
    for (const item of data.results || []) {
      const el = await this.mapToListElement(item);
      items.push(el);
    }

    this.page++;
    if (this.page > this.totalPages) {
      this.done = true;
    }

    return items;
  }

  private getEndpoint(): string {
    const id = this.accountId;

    switch (this.status) {
      case definitions.status.PlanToWatch:
      case definitions.status.Watching:
      case 1: // Watching/Watchlist
        return this.listType === 'tv'
          ? `/account/${id}/watchlist/tv`
          : `/account/${id}/watchlist/movies`;

      case definitions.status.Completed:
      case 2: // Completed = rated
        return this.listType === 'tv'
          ? `/account/${id}/rated/tv`
          : `/account/${id}/rated/movies`;

      case 7: // All - use watchlist as default
        return this.listType === 'tv'
          ? `/account/${id}/watchlist/tv`
          : `/account/${id}/watchlist/movies`;

      default:
        return this.listType === 'tv'
          ? `/account/${id}/watchlist/tv`
          : `/account/${id}/watchlist/movies`;
    }
  }

  private getSortBy(): string {
    if (this.sort === 'title') return 'created_at.asc';
    if (this.sort === 'title_asc') return 'created_at.asc';
    if (this.sort === 'rating') return 'created_at.desc';
    if (this.sort === 'release_date') return 'created_at.desc';
    return 'created_at.asc';
  }

  private async mapToListElement(item: any): Promise<listElement> {
    const isTV = this.listType === 'tv';
    const tmdbId = item.id;
    const title = isTV ? (item.name || item.original_name) : (item.title || item.original_title);
    const cacheKey = `tmdb:${this.listType}:${tmdbId}`;
    const url = `https://www.themoviedb.org/${this.listType}/${tmdbId}`;

    // Determine score (rating field is present on rated lists)
    const score = item.rating || 0;

    // For episodes, check local progress
    let watchedEp = 0;
    if (isTV) {
      const progress = await api.storage.get(`tmdb_progress_${tmdbId}`);
      if (progress) watchedEp = progress.episode || 0;
    } else if (score > 0) {
      watchedEp = 1; // Rated movie = watched
    }

    const totalEp = isTV ? (item.number_of_episodes || 0) : 1;
    const totalSeasons = isTV ? (item.number_of_seasons || 0) : 0;

    const statusVal = this.status === 2 || score > 0
      ? definitions.status.Completed
      : definitions.status.PlanToWatch;

    const el = await this.fn({
      uid: tmdbId,
      apiCacheKey: `tmdb:${tmdbId}`,
      cacheKey,
      type: this.listType as any,
      title,
      url,
      score,
      watchedEp,
      totalEp,
      status: statusVal,
      image: imageUrl(item.poster_path, 'w185'),
      imageLarge: imageUrl(item.poster_path, 'w500'),
      imageBanner: imageUrl(item.backdrop_path, 'w780'),
      tags: '',
      airingState: isTV ? (item.status || '') : '',
      rewatchCount: 0,
      startDate: isTV ? (item.first_air_date || null) : (item.release_date || null),
      finishDate: null,
    });

    return el;
  }
}

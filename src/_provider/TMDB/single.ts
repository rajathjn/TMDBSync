import { SingleAbstract } from '../singleAbstract';
import * as definitions from '../definitions';
import { tmdbRead, tmdbWrite, getAccountId, isAuthenticated } from './helper';
import { imageUrl } from './keys';

export class Single extends SingleAbstract {
  shortName = 'TMDB';

  authenticationUrl = 'https://www.themoviedb.org/settings/api';

  private tmdbId: number = NaN;

  private mediaType: definitions.contentType = 'movie';

  private mediaInfo: any = {};

  private userState: any = {};

  protected handleUrl(url: string) {
    // URL format: https://www.themoviedb.org/movie/{id} or /tv/{id}
    // or internal: tmdb:movie/{id} or tmdb:tv/{id}
    const tmdbRegex = /(?:themoviedb\.org|tmdb:)\/(movie|tv)\/(\d+)/;
    const match = url.match(tmdbRegex);
    if (match) {
      this.mediaType = match[1] as definitions.contentType;
      this.tmdbId = parseInt(match[2]);
      this.type = this.mediaType;
    } else {
      throw new Error(`URL not supported: ${url}`);
    }
  }

  getCacheKey() {
    return `tmdb:${this.mediaType}:${this.tmdbId}`;
  }

  getPageId() {
    return this.tmdbId;
  }

  getApiCacheKey() {
    return `tmdb:${this.tmdbId}`;
  }

  getRulesCacheKey() {
    return `tmdb:${this.tmdbId}`;
  }

  _getStatus(): definitions.status {
    if (this.userState.watchlist) return definitions.status.PlanToWatch;
    if (this.userState.rated) return definitions.status.Completed;
    return definitions.status.NoState;
  }

  _setStatus(status: definitions.status) {
    if (status === definitions.status.PlanToWatch) {
      this.userState.watchlist = true;
    } else if (status === definitions.status.Completed) {
      this.userState.watchlist = false;
    }
  }

  _getStartDate(): definitions.startFinishDate {
    return null;
  }

  _setStartDate(_startDate: definitions.startFinishDate) {
    // TMDB doesn't support start dates
  }

  _getFinishDate(): definitions.startFinishDate {
    return null;
  }

  _setFinishDate(_finishDate: definitions.startFinishDate) {
    // TMDB doesn't support finish dates
  }

  _setRewatchCount(_rewatchCount: definitions.rewatchCount) {
    // Not supported by TMDB
  }

  _getRewatchCount(): definitions.rewatchCount | null {
    return null;
  }

  _setScore(score: definitions.score) {
    // TMDB uses 0.5-10.0 scale, we store as 0-10 integer
    this.userState.rating = score;
  }

  _getScore(): definitions.score {
    return this.userState.rating || 0;
  }

  _setAbsoluteScore(score: definitions.score100) {
    // Convert 0-100 to 0-10
    this.userState.rating = Math.round(score / 10);
  }

  _getAbsoluteScore(): definitions.score100 {
    return (this.userState.rating || 0) * 10;
  }

  _setEpisode(episode: number) {
    this.userState.episode = episode;
  }

  _getEpisode(): number {
    return this.userState.episode || 0;
  }

  _setTags(tags: string) {
    this.userState.tags = tags;
  }

  _getTags(): string {
    return this.userState.tags || '';
  }

  _getTitle(raw = false): string {
    if (this.mediaType === 'movie') {
      return this.mediaInfo.title || this.mediaInfo.original_title || '';
    }
    return this.mediaInfo.name || this.mediaInfo.original_name || '';
  }

  _getTotalEpisodes(): number {
    if (this.mediaType === 'movie') return 1;
    return this.mediaInfo.number_of_episodes || 0;
  }

  _getDisplayUrl(): string {
    return `https://www.themoviedb.org/${this.mediaType}/${this.tmdbId}`;
  }

  _getImage(): string {
    return imageUrl(this.mediaInfo.poster_path, 'w300');
  }

  async _getRating(): Promise<string> {
    if (this.mediaInfo.vote_average) {
      return `${this.mediaInfo.vote_average.toFixed(1)} (${this.mediaInfo.vote_count} votes)`;
    }
    return '';
  }

  async _update(): Promise<void> {
    // Fetch details
    this.mediaInfo = await tmdbRead(`/${this.mediaType}/${this.tmdbId}`, {
      language: 'en-US',
    });

    this._authenticated = await isAuthenticated();

    // Fetch account states (watchlist, rated, favorite)
    if (this._authenticated) {
      try {
        const accountStates = await tmdbRead(
          `/${this.mediaType}/${this.tmdbId}/account_states`,
        );
        this.userState.watchlist = accountStates.watchlist || false;
        this.userState.favorite = accountStates.favorite || false;
        if (accountStates.rated && accountStates.rated.value) {
          this.userState.rating = Math.round(accountStates.rated.value);
          this.userState.rated = true;
        } else {
          this.userState.rating = 0;
          this.userState.rated = false;
        }
        this._onList = this.userState.watchlist || this.userState.rated || this.userState.favorite;
      } catch (e) {
        this.logger.error('Failed to fetch account states', e);
      }
    }

    // Load local episode progress for TV shows
    if (this.mediaType === 'tv') {
      const progress = await api.storage.get(`tmdb_progress_${this.tmdbId}`);
      if (progress) {
        this.userState.episode = progress.episode || 0;
        this.userState.season = progress.season || 1;
      }
    } else {
      // Movies: if rated, episode = 1 (watched)
      if (this.userState.rated) {
        this.userState.episode = 1;
      }
    }

    // Set IDs
    this.ids.tmdb = this.tmdbId;
    this.ids.imdb = this.mediaInfo.imdb_id || '';
  }

  async _sync(): Promise<void> {
    const accountId = await getAccountId();
    if (!accountId) throw new Error('Not authenticated with TMDB');

    // Handle watchlist
    const status = this._getStatus();
    if (status === definitions.status.PlanToWatch || this.userState.watchlist) {
      await tmdbWrite(`/account/${accountId}/watchlist`, {
        media_type: this.mediaType,
        media_id: this.tmdbId,
        watchlist: status === definitions.status.PlanToWatch,
      });
    }

    // Handle rating
    const score = this._getScore();
    if (score > 0) {
      // TMDB accepts 0.5-10.0 in 0.5 increments
      const ratingValue = Math.max(0.5, Math.min(10, score));
      await tmdbWrite(`/${this.mediaType}/${this.tmdbId}/rating`, {
        value: ratingValue,
      });
    }

    // Save local episode progress for TV
    if (this.mediaType === 'tv') {
      await api.storage.set(`tmdb_progress_${this.tmdbId}`, {
        episode: this._getEpisode(),
        season: this.userState.season || 1,
        updatedAt: Date.now(),
      });
    }
  }

  async _delete(): Promise<void> {
    const accountId = await getAccountId();
    if (!accountId) return;

    // Remove from watchlist
    try {
      await tmdbWrite(`/account/${accountId}/watchlist`, {
        media_type: this.mediaType,
        media_id: this.tmdbId,
        watchlist: false,
      });
    } catch {
      // Ignore
    }

    // Remove rating
    try {
      await tmdbWrite(`/${this.mediaType}/${this.tmdbId}/rating`, {}, 'DELETE');
    } catch {
      // Ignore
    }

    // Clear local progress
    await api.storage.remove(`tmdb_progress_${this.tmdbId}`);
  }

  getPageRelations() {
    return [
      {
        name: 'TMDB',
        icon: 'https://www.themoviedb.org/assets/2/v4/logos/v2/blue_square_1-5bdc75aaebeb75dc7ae79426ddd9be3b2be1e342510f8202baf6bffa71d7f5c4.svg',
        link: this._getDisplayUrl(),
      },
    ];
  }

  public getTmdbId(): number {
    return this.tmdbId;
  }

  public getMediaType(): definitions.contentType {
    return this.mediaType;
  }

  public async addToWatchlist(): Promise<void> {
    const accountId = await getAccountId();
    if (!accountId) throw new Error('Not authenticated');
    await tmdbWrite(`/account/${accountId}/watchlist`, {
      media_type: this.mediaType,
      media_id: this.tmdbId,
      watchlist: true,
    });
    this.userState.watchlist = true;
    this._onList = true;
  }

  public async removeFromWatchlist(): Promise<void> {
    const accountId = await getAccountId();
    if (!accountId) throw new Error('Not authenticated');
    await tmdbWrite(`/account/${accountId}/watchlist`, {
      media_type: this.mediaType,
      media_id: this.tmdbId,
      watchlist: false,
    });
    this.userState.watchlist = false;
  }

  public async rateItem(value: number): Promise<void> {
    const clamped = Math.max(0.5, Math.min(10, Math.round(value * 2) / 2));
    await tmdbWrite(`/${this.mediaType}/${this.tmdbId}/rating`, { value: clamped });
    this.userState.rating = Math.round(clamped);
    this.userState.rated = true;
  }

  public async deleteRating(): Promise<void> {
    await tmdbWrite(`/${this.mediaType}/${this.tmdbId}/rating`, {}, 'DELETE');
    this.userState.rating = 0;
    this.userState.rated = false;
  }

  public isOnWatchlist(): boolean {
    return !!this.userState.watchlist;
  }

  public isRated(): boolean {
    return !!this.userState.rated;
  }

  public getUserRating(): number {
    return this.userState.rating || 0;
  }
}

import * as definitions from './definitions';

import { ProgressRelease } from '../utils/progressRelease';
import { predictionXhrGET, ProgressItem } from '../background/releaseProgressUtils';

import { emitter, globalEmit } from '../utils/emitter';
import { SafeError } from '../utils/errors';
import { returnYYYYMMDD } from '../utils/general';
import { errorMessage as _errorMessage } from './Errors';
import { point10 } from './ScoreMode/point10';
import { SyncTypes } from './helper';
import { Progress } from '../utils/progress';

Object.seal(emitter);

export abstract class SingleAbstract {
  constructor(protected url: string) {
    this.handleUrl(url);
    this.logger = con.m('[S]', '#348fff');
    return this;
  }

  protected logger;

  protected type: definitions.contentType | null = null;

  protected syncMethod: definitions.syncMethod = 'normal';

  protected persistenceState?: ReturnType<SingleAbstract['getStateEl']>;

  protected undoState;

  protected lastError;

  protected askCompleted = false;

  public abstract shortName: string;

  protected abstract authenticationUrl: string;

  protected rewatchingSupport = true;

  protected consideringSupport = false;

  protected datesSupport = true;

  protected ids = {
    tmdb: NaN,
    imdb: '',
  };

  protected options: {
    u: string;
    c: any;
    r: any;
    p: any;
  } | null = null;

  protected abstract handleUrl(url: string);

  public getType() {
    return this.type;
  }

  public getUrl() {
    return this.url;
  }

  public supportsRewatching() {
    return this.rewatchingSupport;
  }

  public supportsConsidering() {
    return this.consideringSupport;
  }

  public supportsDates() {
    return this.datesSupport;
  }

  public abstract getCacheKey();

  public abstract getPageId();

  public getApiCacheKey(): string | number {
    return this.getKey([]);
  }

  public getRulesCacheKey(): string | number {
    return this.getKey([]);
  }

  abstract _setStatus(status: definitions.status): void;

  public setStatus(status: definitions.status): SingleAbstract {
    status = Number(status);
    this._setStatus(status);
    return this;
  }

  abstract _getStatus(): definitions.status | number;

  public getStatus(): definitions.status {
    if (!this.isOnList()) return definitions.status.NoState;
    return this._getStatus();
  }

  abstract _setStartDate(startDate: definitions.startFinishDate): void;

  public setStartDate(startDate: definitions.startFinishDate): SingleAbstract {
    if (this.supportsDates()) {
      this._setStartDate(startDate);
    }
    return this;
  }

  abstract _getStartDate(): definitions.startFinishDate;

  public getStartDate(): definitions.startFinishDate {
    if (this.supportsDates()) {
      return this._getStartDate();
    }
    return null;
  }

  abstract _setFinishDate(finishDate: definitions.startFinishDate): void;

  public setFinishDate(finishDate: definitions.startFinishDate): SingleAbstract {
    if (this.supportsDates()) {
      this._setFinishDate(finishDate);
    }
    return this;
  }

  abstract _getFinishDate(): definitions.startFinishDate;

  public getFinishDate(): definitions.startFinishDate {
    if (this.supportsDates()) {
      return this._getFinishDate();
    }
    return null;
  }

  abstract _setRewatchCount(rewatchCount: definitions.rewatchCount): void;

  public setRewatchCount(rewatchCount: definitions.rewatchCount): SingleAbstract {
    if (this.supportsRewatching()) {
      this._setRewatchCount(rewatchCount);
    }
    return this;
  }

  abstract _getRewatchCount(): definitions.rewatchCount | null;

  public getRewatchCount(): definitions.rewatchCount | null {
    if (this.supportsRewatching()) {
      return this._getRewatchCount();
    }
    return null;
  }

  public getScoreMode() {
    return point10;
  }

  abstract _setScore(score: definitions.score): void;

  /**
   * @deprecated Use setAbsoluteScore instead
   */
  public setScore(score: definitions.score): SingleAbstract {
    score = parseInt(`${score}`);
    if (!score) score = 0;
    this._setScore(score);
    return this;
  }

  abstract _getScore(): definitions.score;

  /**
   * @deprecated Use getAbsoluteScore instead
   */
  public getScore(): definitions.score {
    const score = this._getScore();
    if (!score) return 0;
    return score;
  }

  abstract _setAbsoluteScore(score: definitions.score100): void;

  public setAbsoluteScore(score: definitions.score100): SingleAbstract {
    score = parseInt(`${score}`);
    this._setAbsoluteScore(score);
    return this;
  }

  abstract _getAbsoluteScore(): definitions.score100;

  public getAbsoluteScore(): definitions.score100 {
    const score = this._getAbsoluteScore();
    if (!score) return 0;
    return score;
  }

  abstract _setEpisode(episode: number): void;

  public setEpisode(episode: number): SingleAbstract {
    episode = parseInt(`${episode}`);
    if (this.getTotalEpisodes() && episode > this.getTotalEpisodes())
      episode = this.getTotalEpisodes();
    this._setEpisode(episode);
    return this;
  }

  abstract _getEpisode(): number;

  public getEpisode(): number {
    return this._getEpisode();
  }

  abstract _setTags(tags: string): void;

  abstract _getTags(): string;

  public setStreamingUrl(streamingUrl: string): SingleAbstract {
    if (this.options) {
      this.options.u = streamingUrl;
    }
    return this;
  }

  public getStreamingUrl(): string | undefined {
    if (this.options && this.options.u) {
      return this.options.u;
    }

    return undefined;
  }

  public cleanTags() {
    this.options = null;
  }

  protected progress?: ProgressRelease;

  protected progressXhr?: ProgressItem[];

  public async initProgress() {
    const xhr = await predictionXhrGET(this.getType()!, this.getApiCacheKey());
    return new ProgressRelease(this.getCacheKey(), this.getType()!)
      .init({
        uid: this.getCacheKey(),
        apiCacheKey: this.getApiCacheKey(),
        title: this.getTitle(),
        cacheKey: this.getCacheKey(),
        progressMode: this.getProgressMode(),
        watchedEp: this.getEpisode(),
        single: this,
        xhr,
      })
      .then(progress => {
        this.updateProgress = false;
        this.progress = progress;
        this.progressXhr = xhr;
      });
  }

  public getProgress() {
    if (!this.progress) return null;
    return this.progress;
  }

  public getProgressFormatted() {
    if (!this.progressXhr || !this.progressXhr.length) return [];
    return this.progressXhr.map(el => new Progress(el, this.getType()!));
  }

  public getProgressOptions() {
    return this.getProgressFormatted().filter(el => el.getState() !== 'complete');
  }

  public getProgressCompleted() {
    return this.getProgressFormatted().filter(el => el.getState() === 'complete');
  }

  private updateProgress = false;

  public getProgressMode(): string {
    if (this.options && this.options.p) {
      return this.options.p;
    }

    return '';
  }

  public setProgressMode(mode: string): void {
    if (this.options) {
      this.options.p = mode;
      this.updateProgress = true;
    }
    utils
      .setEntrySettings(this.type, this.getCacheKey(), this.options, this._getTags())
      .then(() => this.initProgress());
  }

  public getProgressKey() {
    let mode = this.getProgressMode();

    if (!mode) {
      if (this.getType() === 'movie') {
        mode = api.settings.get('progressIntervalDefaultAnime');
      } else {
        mode = api.settings.get('progressIntervalDefaultAnime');
      }
    }

    if (!mode) return null;

    const res = /^([^/]*)\/(.*)$/.exec(mode);

    if (!res) return null;

    return {
      key: mode,
      lang: res[1],
      type: res[2],
    };
  }

  public getPageRelations(): { name: string; icon: string; link: string }[] {
    const res: { name: string; icon: string; link: string }[] = [];

    if (this.ids.tmdb && !Number.isNaN(this.ids.tmdb)) {
      res.push({
        name: 'TMDB',
        icon: 'https://www.themoviedb.org/assets/2/favicon-32x32.png',
        link: `https://www.themoviedb.org/${this.type}/${this.ids.tmdb}`,
      });
    }

    if (this.ids.imdb) {
      res.push({
        name: 'IMDb',
        icon: 'https://m.media-amazon.com/images/G/01/imdb/images-ANDW73HA/favicon_desktop_32x32._CB1582158068_.png',
        link: `https://www.imdb.com/title/${this.ids.imdb}`,
      });
    }

    return res;
  }

  public fillRelations(): Promise<void> {
    return Promise.resolve();
  }

  abstract _update(): Promise<void>;

  public update(): Promise<void> {
    this.logger.log('[SINGLE]', 'Update info', this.ids);
    this.lastError = null;
    return this._update()
      .catch(e => {
        this.lastError = e;
        throw e;
      })
      .then(() => {
        this.persistenceState = this.getStateEl();

        return utils.getEntrySettings(this.type, this.getCacheKey(), this._getTags());
      })
      .then(options => {
        this.options = options;
        this.registerEvent();
        this.emitUpdate('state');
      });
  }

  abstract _sync(): Promise<void>;

  public async sync(): Promise<void> {
    this.logger.log('[SINGLE]', 'Sync', this.ids);
    this.lastError = null;
    this._setTags(
      await utils.setEntrySettings(this.type, this.getCacheKey(), this.options, this._getTags()),
    );
    this.fixDates();
    return this._sync()
      .catch(e => {
        this.lastError = e;
        throw e;
      })
      .then(() => {
        this.undoState = this.persistenceState;
        if (this.updateProgress) this.initProgress();
        this._onList = true;
        this.emitUpdate();
      });
  }

  public emitUpdate(action: 'update' | 'state' = 'update') {
    globalEmit(`${action}.${this.getCacheKey()}`, {
      id: this.getPageId(),
      type: this.getType(),
      cacheKey: this.getCacheKey(),
      state: this.getStateEl(),
      meta: {
        title: this.getTitle(),
        image: this.getImage(),
        tmdbId: this.getTmdbId(),
        totalEp: this.getTotalEpisodes(),
        url: this.getUrl(),
      },
    });
  }

  abstract _delete(): Promise<void>;

  public async delete(): Promise<void> {
    return this._delete().then(() => {
      this._onList = false;
      globalEmit(`delete.${this.getCacheKey()}`, {
        id: this.getPageId(),
        type: this.getType(),
        cacheKey: this.getCacheKey(),
      });
    });
  }

  protected globalUpdateEvent;

  protected registerEvent() {
    if (!this.globalUpdateEvent) {
      this.globalUpdateEvent = emitter.on(`update.${this.getCacheKey()}`, data =>
        this.updateEvent(data),
      );
    }
  }

  protected updateEvent(data) {
    if (this.isDirty()) {
      this.logger.log('Ignore event');
      return;
    }

    if (data && data.state) {
      this.setStateEl(data.state);
      this.persistenceState = this.getStateEl();
      emitter.emit('syncPage_fillUi');
    }
  }

  public isDirty(): boolean {
    return (
      JSON.stringify(this.persistenceState) !== JSON.stringify(this.getStateEl()) ||
      this.updateProgress
    );
  }

  public isValueDirty(key: keyof ReturnType<SingleAbstract['getStateEl']>): boolean {
    if (!this._onList) {
      return true;
    }
    if (this.persistenceState) {
      return this.persistenceState[key] !== this.getStateEl()[key];
    }
    return false;
  }

  public undo(): Promise<void> {
    this.logger.log('[SINGLE]', 'Undo', this.undoState);
    if (!this.undoState) throw new SafeError('No undo state found');
    if (!this.undoState.onList) {
      // @ts-ignore
      if (typeof this.delete === 'undefined') throw new Error('Deleting an entry is not supported');
      // @ts-ignore
      return this.delete().then(() => {
        this.setStateEl(this.undoState);
        this.undoState = null;
      });
    }
    this.setStateEl(this.undoState);
    return this.sync().then(() => {
      this.undoState = null;
    });
  }

  abstract _getTitle(raw: boolean): string;

  public getTitle(raw = false) {
    return this._getTitle(raw);
  }

  abstract _getTotalEpisodes(): number;

  public getTotalEpisodes() {
    let eps = this._getTotalEpisodes();
    if (!eps) eps = 0;
    return eps;
  }

  protected _onList = false;

  public isOnList() {
    return this._onList;
  }

  protected _authenticated = false;

  public isAuthenticated() {
    return this._authenticated;
  }

  abstract _getDisplayUrl(): string;

  public getDisplayUrl(): string {
    return this._getDisplayUrl();
  }

  public getTmdbUrl(): string | null {
    if (this.ids.tmdb && !Number.isNaN(this.ids.tmdb)) {
      return `https://www.themoviedb.org/${this.getType()}/${this.ids.tmdb}`;
    }
    return null;
  }

  public getTmdbId(): number | null {
    if (this.ids.tmdb && !Number.isNaN(this.ids.tmdb)) {
      return this.ids.tmdb;
    }
    return null;
  }

  public getIds() {
    return this.ids;
  }

  abstract _getImage(): string;

  public getImage(): string {
    return this._getImage();
  }

  public setImage?(url: string): void;

  abstract _getRating(): Promise<string>;

  public getRating(): Promise<string> {
    return this._getRating().then(rating => {
      if (!rating) return 'N/A';
      return rating;
    });
  }

  public setResumeWatching(url: string, ep: number) {
    return utils.setResumeWaching(url, ep, this.type, this.getCacheKey());
  }

  public getResumeWatching(): { url: string; ep: number } | null {
    if (this.options && this.options.r) return this.options.r;
    return null;
  }

  public setContinueWatching(url: string, ep: number) {
    return utils.setContinueWaching(url, ep, this.type, this.getCacheKey());
  }

  public getContinueWatching(): { url: string; ep: number } | null {
    if (this.options && this.options.c) return this.options.c;
    return null;
  }

  public increaseRewatchCount(): void {
    //  do nothing
  }

  public finishedAiring(): boolean {
    return true;
  }

  getStateEl() {
    return {
      onList: this.isOnList(),
      episode: this.getEpisode(),
      status: this.getStatus(),
      startDate: this.getStartDate(),
      finishDate: this.getFinishDate(),
      rewatchCount: this.getRewatchCount(),
      score: this.getScore(),
      absoluteScore: this.getAbsoluteScore(),
      tags: this._getTags(),
    };
  }

  setStateEl(state) {
    this._onList = state.onList;
    this.setEpisode(state.episode);
    this.setStatus(state.status);
    this.setStartDate(state.startDate);
    this.setFinishDate(state.finishDate);
    this.setRewatchCount(state.rewatchCount);
    this.setScore(state.score);
    if (state.absoluteScore) this.setAbsoluteScore(state.absoluteScore);
  }

  getStateDiff() {
    const persistance = this.getStateEl();
    if (persistance && this.undoState) {
      const diff: any = {};
      for (const key in persistance) {
        if (persistance[key] !== this.undoState[key]) {
          diff[key] = persistance[key];
        }
      }
      return diff;
    }
    return undefined;
  }

  public getSyncMethod(): definitions.syncMethod {
    return this.syncMethod;
  }

  public setSyncMethod(method: definitions.syncMethod) {
    this.syncMethod = method;
  }

  private fixDates() {
    if (!this.supportsDates() || this.getSyncMethod() === 'listSync') {
      return;
    }

    const today = returnYYYYMMDD();
    if (
      this.getStartDate() === null &&
      this._getStatus() === definitions.status.Watching &&
      this._getEpisode() > 0
    ) {
      this.setStartDate(today);
    }

    if (this.getFinishDate() === null && this._getStatus() === definitions.status.Completed) {
      this.setFinishDate(today);

      if (this.getStartDate() === null) {
        this.setStartDate(today);
      }
    }
  }

  public async lifeCycleHook(state: 'afterCheckSync' | 'beforeSync') {
    if (this.askCompleted) {
      if (
        (state === 'afterCheckSync' && api.settings.get('askBefore')) ||
        (state === 'beforeSync' && !api.settings.get('askBefore'))
      ) {
        this.askCompleted = false;
        if (this.getStatus() === definitions.status.Rewatching) {
          await this.finishRewatchingMessage();
        } else {
          await this.finishWatchingMessage();
        }
      }
    }
  }

  public async checkSync(episode: number): Promise<boolean> {
    const curEpisode = this.getEpisode();
    const curStatus = this.getStatus();

    if (curStatus === definitions.status.Completed) {
      if (episode === 1) {
        return this.startRewatchingMessage();
      }
      return false;
    }

    if (curEpisode >= episode) {
      return false;
    }

    if (episode && episode === this.getTotalEpisodes() && this.finishedAiring()) {
      this.askCompleted = true;
      return true;
    }

    if (curStatus !== definitions.status.Watching && curStatus !== definitions.status.Rewatching) {
      return this.startWatchingMessage();
    }

    return true;
  }

  public async startWatchingMessage() {
    return utils
      .flashConfirm(api.storage.lang(`syncPage_flashConfirm_start_${this.getType()}`), 'add')
      .then(res => {
        if (res) {
          this.setStatus(definitions.status.Watching);
          this.setStartDate(returnYYYYMMDD());
        }
        return res;
      });
  }

  public async finishWatchingMessage(): Promise<boolean> {
    const currentScore = this.getScoreCheckboxValue();

    let checkHtml =
      '<div><select id="finish_score" style="margin-top:5px; color:white; background-color:#4e4e4e; border: none;">';
    this.getScoreCheckbox().forEach(el => {
      checkHtml += `<option value="${el.value}" ${currentScore === el.value ? 'selected' : ''}>${
        el.label
      }</option>`;
    });
    checkHtml += '</select></div>';

    return utils
      .flashConfirm(api.storage.lang('syncPage_flashConfirm_complete') + checkHtml, 'complete')
      .then(res => {
        if (res) {
          this.setStatus(definitions.status.Completed);
          this.setFinishDate(returnYYYYMMDD());
          if (!this.getStartDate()) {
            this.setStartDate(returnYYYYMMDD());
          }
          const finishScore = Number(j.$('#finish_score').val());
          if (finishScore > 0) {
            this.logger.log(`finish_score: ${j.$('#finish_score :selected').val()}`);
            this.handleScoreCheckbox(j.$('#finish_score :selected').val());
          }
        }

        return res;
      });
  }

  public async startRewatchingMessage(): Promise<boolean> {
    return utils
      .flashConfirm(
        api.storage.lang(`syncPage_flashConfirm_rewatch_start_${this.getType()}`),
        'add',
      )
      .then(res => {
        if (res) this.setStatus(definitions.status.Rewatching);
        return res;
      });
  }

  public async finishRewatchingMessage(): Promise<boolean> {
    return utils
      .flashConfirm(
        api.storage.lang(`syncPage_flashConfirm_rewatch_finish_${this.getType()}`),
        'complete',
      )
      .then(res => {
        if (res) {
          this.setStatus(definitions.status.Completed);
          this.increaseRewatchCount();
        }
        return res;
      });
  }

  public getScoreCheckbox() {
    return this.getScoreMode().getOptions();
  }

  public getScoreCheckboxValue() {
    return this.getScoreMode().valueToOptionValue(this.getAbsoluteScore());
  }

  public handleScoreCheckbox(value) {
    this.setAbsoluteScore(this.getScoreMode().optionValueToValue(value));
  }

  public getDisplayScoreCheckbox() {
    const curScore = this.getScoreCheckboxValue();
    const labelEl = this.getScoreCheckbox().filter(el => el.value === curScore);
    if (labelEl.length) return labelEl[0].label;
    return '';
  }

  public getStatusCheckbox() {
    const statusEs = [
      {
        value: definitions.status.Watching.toString(),
        label: api.storage.lang(`UI_Status_watching_${this.getType()}`),
      },
      {
        value: definitions.status.Completed.toString(),
        label: api.storage.lang('UI_Status_Completed'),
      },
      { value: definitions.status.Onhold.toString(), label: api.storage.lang('UI_Status_OnHold') },
      {
        value: definitions.status.Dropped.toString(),
        label: api.storage.lang('UI_Status_Dropped'),
      },
      {
        value: definitions.status.PlanToWatch.toString(),
        label: api.storage.lang(`UI_Status_planTo_${this.getType()}`),
      },
    ];

    if (this.supportsRewatching()) {
      statusEs.push({
        value: definitions.status.Rewatching.toString(),
        label: api.storage.lang(`UI_Status_Rewatching_${this.getType()}`),
      });
    }
    if (this.supportsConsidering()) {
      statusEs.push({
        value: definitions.status.Considering.toString(),
        label: api.storage.lang('UI_Status_Considering'),
      });
    }

    return statusEs;
  }

  public handleStatusCheckbox(value) {
    this.setStatus(value);
  }

  public getStatusCheckboxValue() {
    return this.getStatus();
  }

  public getKey(allowed: SyncTypes[], forceMal = true) {
    if (this.ids.tmdb && !Number.isNaN(this.ids.tmdb)) return `tmdb:${this.ids.tmdb}`;
    return NaN;
  }

  public getLastError() {
    return this.lastError;
  }

  public getLastErrorMessage() {
    return this.errorMessage(this.getLastError());
  }

  flashmError(error) {
    utils.flashm(this.errorMessage(error), { error: true, type: 'error' });
  }

  errorMessage(error) {
    return _errorMessage(error, this.authenticationUrl);
  }
}

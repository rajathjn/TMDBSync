/* eslint-disable no-shadow */
interface rules {
  provider: 'firebase' | 'user';
  cache?: boolean;
  updated: number;
  last_modified?: string;
  rules: {
    from: {
      title?: string;
      url: number;
      start: number;
      end: number;
    };
    to: {
      title?: string;
      url: number;
      start: number;
      end: number;
    };
  }[];
}

export class RulesClass {
  protected logger;

  protected state: rules | undefined;

  constructor(
    protected cacheKey: string | number,
    protected type: 'movie' | 'tv',
  ) {
    this.logger = con.m('Rules');
    return this;
  }

  public async init() {
    this.state = await this.getCache();

    if (
      !this.state ||
      (this.state.provider === 'firebase' &&
        this.state.updated &&
        this.state.updated + 7 * 24 * 60 * 60 * 1000 < new Date().getTime())
    ) {
      const tempState = await this.api();
      if (tempState) this.state = tempState;
    }

    this.logger.m('Result').log(this.state);

    if (this.state) {
      await this.setCache(this.state);
    }
    return this;
  }

  public getRules() {
    if (this.state && this.state.rules && this.state.rules.length) return this.state.rules;
    return [];
  }

  protected async api(): Promise<rules | undefined> {
    const logger = this.logger.m('API');
    try {
      if (this.type !== 'movie' && this.type !== 'tv') {
        logger.info('Only supports movie/tv');
        return undefined;
      }

      // TMDBSync does not use external rules API
      logger.log('Rules API not available in TMDBSync');
      return undefined;
    } catch (e) {
      logger.error(e);
      return undefined;
    }
  }

  protected async getCache(): Promise<rules | undefined> {
    return api.storage.get(`${this.type}/${this.cacheKey}/Rules`).then(state => {
      if (state) state.cache = true;
      return state;
    });
  }

  protected setCache(cache: rules) {
    cache = JSON.parse(JSON.stringify(cache));
    return api.storage.set(`${this.type}/${this.cacheKey}/Rules`, cache);
  }

  public activeRule: any | undefined;

  public applyRules(currentEpisode: number, rules?): { url: string; offset: number } | undefined {
    this.activeRule = undefined;
    if (!rules) rules = this.getRules();
    const rule = rules.find(el => el.from.start <= currentEpisode && el.from.end >= currentEpisode);

    if (rule) {
      this.activeRule = rule;
      return {
        url: rule.to.url,
        offset: rule.to.start - rule.from.start,
      };
    }

    // If continuous counting and seasons are merged (Crunchyroll: Re:ZERO Season 2)
    if (rules.length > 1) {
      const selfRule = rules.find(el => el.from.url === el.to.url && currentEpisode > el.from.end);
      if (selfRule) {
        const offset = selfRule.to.start - selfRule.from.start;
        const newEp = currentEpisode + offset;
        const res = this.applyRules(
          newEp,
          rules.filter(el => el.from.url !== el.to.url),
        );
        if (res) {
          res.offset += offset;
          return res;
        }
      }
    }

    return undefined;
  }
}

import type { SyncPage } from '../pages-sync/syncPage';

export interface pageInterface {
  domain: string | string[];
  languages: string[]; // (ISO language name) https://en.wikipedia.org/wiki/List_of_ISO_639-1_codes
  name: string;
  type: 'movie' | 'tv';
  isSyncPage: (url: string) => boolean; // Return true if the current page is the sync page (watching page)
  isOverviewPage?: (url: string) => boolean; // Return true if the current page is the Overview page
  getImage?: () => Promise<string | undefined> | string | undefined; // Return an image for the entry
  sync: {
    // Definitions for the sync page
    getTitle: (url: string) => string; // Returns the title, used for the search on TMDB
    getIdentifier: (url: string) => string; // An unique identifier. Has to be the same on the sync and overview page
    getOverviewUrl: (url: string) => string; // Return a link to the Overview page.
    getEpisode: (url: string) => number; // Return the recognized episode number as integer (1 for movies).
    getVolume?: (url: string) => number; // (optional) Return the current season number
    getImage?: () => string | undefined; // Return an image for the entry
    nextEpUrl?: (url: string) => string | undefined; // (optional) return the link to the next episode
    uiSelector?: (selector: string) => void; // (optional) Inject a small ui with current status
    getTmdbUrl?: () => Promise<string | false> | string | false; // (optional) Return the TMDB URL if the page provides that info.
  };
  overview?: {
    getTitle: (url: string) => string;
    getIdentifier: (url: string) => string;
    uiSelector: (selector: string) => void;
    getImage?: () => string | undefined;
    getTmdbUrl?: () => Promise<string | false> | string | false;
    list?: {
      offsetHandler: boolean;
      elementsSelector: () => JQuery<HTMLElement>;
      elementUrl?: (selector: JQuery<HTMLElement>) => string;
      elementEp: (selector: JQuery<HTMLElement>) => number;
      paginationNext?: (updateCheck: boolean) => boolean;
      handleListHook?: (ep: number, epList: JQuery<HTMLElement>[]) => void;
      getTotal?: () => number | undefined;
    };
  };
  database?: string | undefined;
  init: (page: SyncPage) => void; // Controls when to start the check. Every time page.handlePage() is called it checks the overview/sync page.
}

export interface pageState {
  on: 'SYNC' | 'OVERVIEW';
  title: string;
  identifier: string;
  episode?: number;
  detectedEpisode?: number;
  volume?: number;
}

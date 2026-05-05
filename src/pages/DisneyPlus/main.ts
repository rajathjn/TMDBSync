import { pageInterface } from '../pageInterface';

let titleName = '';
let titleId = '';
let episode = 0;
let season = 0;
let isMovie = false;

export const DisneyPlus: pageInterface = {
  name: 'DisneyPlus',
  domain: 'https://www.disneyplus.com',
  languages: ['Many'],
  type: 'tv',
  isSyncPage(url) {
    return /\/video\//.test(url);
  },
  isOverviewPage(url) {
    return /\/series\/|\/movies\//.test(url);
  },
  sync: {
    getTitle(url) {
      if (isMovie) return titleName;
      if (season > 1) return `${titleName} Season ${season}`;
      return titleName;
    },
    getIdentifier(url) {
      if (isMovie) return titleId;
      return `${titleId}?s=${season}`;
    },
    getOverviewUrl(url) {
      return `${DisneyPlus.domain}/series/${titleId}`;
    },
    getEpisode(url) {
      if (isMovie) return 1;
      return episode;
    },
  },
  overview: {
    getTitle(url) {
      return j.$('h2[class*="title"]').first().text().trim() || titleName;
    },
    getIdentifier(url) {
      const parts = url.split('/');
      return parts[parts.length - 1] || titleId;
    },
    uiSelector(selector) {
      j.$('h2[class*="title"]').first().after(j.html(selector));
    },
  },
  init(page) {
    api.storage.addStyle(
      require('!to-string-loader!css-loader!less-loader!./style.less').toString(),
    );

    let lastUrl = '';
    utils.urlChangeDetect(function () {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        page.reset();
        check();
      }
    });

    j.$(document).ready(function () {
      check();
    });

    function check() {
      if (DisneyPlus.isSyncPage(window.location.href)) {
        utils.waitUntilTrue(
          () => {
            return Boolean(
              j.$('[class*="title-field"]').length || j.$('h2[class*="title"]').length,
            );
          },
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      } else if (DisneyPlus.isOverviewPage!(window.location.href)) {
        utils.waitUntilTrue(
          () => Boolean(j.$('h2[class*="title"]').length),
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      }
    }

    function extractInfo() {
      titleName =
        j.$('[class*="title-field"]').first().text().trim() ||
        j.$('h2[class*="title"]').first().text().trim() ||
        '';

      const url = window.location.href;
      isMovie = /\/movies\//.test(url);

      const idMatch = url.match(/\/(?:video|series|movies)\/([^/?#]+)/);
      titleId = idMatch ? idMatch[1] : '';

      const metaText = j.$('[class*="subtitle"]').first().text().trim();
      const epMatch = metaText.match(/S(\d+)\s*[:\s]*E(\d+)/i);
      if (epMatch && !isMovie) {
        season = parseInt(epMatch[1]);
        episode = parseInt(epMatch[2]);
      } else {
        season = 1;
        episode = isMovie ? 1 : 0;
      }
    }
  },
};

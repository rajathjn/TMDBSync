import { pageInterface } from '../pageInterface';

let titleName = '';
let videoId = '';

export const YouTube: pageInterface = {
  name: 'YouTube',
  domain: 'https://www.youtube.com',
  languages: ['Many'],
  type: 'tv',
  isSyncPage(url) {
    return /\/watch\?/.test(url) || /\/watch\//.test(url);
  },
  sync: {
    getTitle(url) {
      return titleName;
    },
    getIdentifier(url) {
      return videoId;
    },
    getOverviewUrl(url) {
      return `https://www.youtube.com/watch?v=${videoId}`;
    },
    getEpisode(url) {
      return 1;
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
      if (YouTube.isSyncPage(window.location.href)) {
        utils.waitUntilTrue(
          () => {
            return Boolean(
              j.$('h1.ytd-watch-metadata yt-formatted-string').length ||
                j.$('#title h1 yt-formatted-string').length,
            );
          },
          () => {
            extractInfo();
            page.handlePage();
          },
        );
      }
    }

    function extractInfo() {
      titleName =
        j.$('h1.ytd-watch-metadata yt-formatted-string').first().text().trim() ||
        j.$('#title h1 yt-formatted-string').first().text().trim() ||
        '';

      const vParam = utils.urlParam(window.location.href, 'v');
      videoId = vParam || '';
    }
  },
};

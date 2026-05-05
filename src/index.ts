import { SyncPage } from './pages-sync/syncPage';
import { PlayerSingleton, shortcutListener } from './utils/player';
import { pages } from './pages/pages';
import { floatClick } from './floatbutton/userscript';
import { initUserProgressScheduler } from './background/releaseProgress';
import { pwa } from './floatbutton/userscriptPwa';
import { databaseRequest, initDatabase } from './background/database';
import { NotFoundError } from './_provider/Errors';

let page;

async function main() {
  if (
    window.location.hostname === 'themoviedb.org' &&
    window.location.pathname.startsWith('/pwa')
  ) {
    injectDb();
    pwa();
  } else {
    await runPage();
  }

  shortcutListener(shortcut => {
    con.log('[content] Shortcut', shortcut);
    switch (shortcut.shortcut) {
      case 'correctionShort':
        page.openCorrectionUi();
        break;
      case 'syncShort':
        j.$('#tmdbSyncProgress').addClass('ms-done');
        j.$('.flash.type-update .sync').click();
        break;
      default:
    }
  });

  initUserProgressScheduler();
}

const css =
  'font-size: 40px; padding-bottom: 3px; color: white; text-shadow: -1px -1px #2e51a2, 1px -1px #2e51a2, -1px 1px #2e51a2, 1px 1px #2e51a2, 2px 2px #2e51a2, 3px 3px #2e51a2;';
console.log('%cTMDBSync', css, `Version: ${api.storage.version()}`);

api.settings.init().then(() => {
  main();
});

async function runPage() {
  const pageObjects = pages;

  try {
    if (inIframe()) throw 'iframe';
    page = new SyncPage(window.location.href, pageObjects, floatClick);
  } catch (e) {
    con.info(e);
    iframe();
    return;
  }
  page.init();
  api.storage.set('iframePlayer', 'null');
  setInterval(async function () {
    const item = await api.storage.get('iframePlayer');
    if (typeof item !== 'undefined' && item !== 'null') {
      PlayerSingleton.getInstance().setIframeProgress(item);
      api.storage.set('iframePlayer', 'null');
    }
  }, 2000);
}

function iframe() {
  const player = PlayerSingleton.getInstance().startTracking();
  player.addListener('iframe', item => {
    api.storage.set('iframePlayer', item);
  });
}

function inIframe() {
  try {
    return window.self !== window.top;
  } catch (e) {
    return true;
  }
}

let dbActive = false;
function injectDb() {
  api.request.database = async (call, param) => {
    if (!dbActive) {
      await initDatabase();
      dbActive = true;
    }
    return databaseRequest(call, param);
  };
}

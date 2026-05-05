import { isValidPattern } from 'webext-patterns';
import { domainType } from '../background/customDomain';
import { hasDomainPermission } from './manifest';
import { greaterOrEqualCurrentVersion } from './version';
import { getPages } from './quicklinksBuilder';

export function getPageOptions() {
  const options = [
    { key: 'iframe', title: 'Video Iframe' },
    { key: 'hostpermission', title: 'Host Permission' },
    { key: 'spacer1', title: '-_-_-' },
  ];

  const pageOptions: {
    key: string;
    title: string;
  }[] = [];

  getPages().forEach(page => {
    pageOptions.push({
      key: page.key,
      title: page.name,
    });
  });

  pageOptions.sort((a, b) => utils.sortAlphabetically(a.title, b.title));

  return options.concat(pageOptions);
}

export class MissingPermissions {
  options: { key: string; title: string }[];

  missingPermissions: {} = {};

  constructor() {
    this.options = getPageOptions();
  }

  async init() {
    // TMDBSync does not have a permissions backend
    this.missingPermissions = {};
  }

  getMissingPermissions(currentCustomDomains: domainType[]) {
    const formated = this.getFormatedPermissions();

    console.log(currentCustomDomains);
    // check if already added or already in the manifest
    return formated
      .filter(perm => {
        return !currentCustomDomains.some(
          currentPerm => currentPerm.page === perm.page && currentPerm.domain === perm.domain,
        );
      })
      .filter(perm => !hasDomainPermission(perm.domain));
  }

  private getFormatedPermissions() {
    const formatted: domainType[] = [];

    for (const key in this.missingPermissions) {
      this.missingPermissions[key].forEach(perm => {
        formatted.push({
          page: key,
          domain: perm,
          auto: true,
        });
      });
    }

    return formatted;
  }
}

export async function hasMissingPermissions(): Promise<boolean> {
  if (api.type !== 'webextension') return false;
  const missingPermissions = new MissingPermissions();
  await missingPermissions.init();
  const missing = missingPermissions.getMissingPermissions(api.settings.get('customDomains'));
  con.m('Missing Permissions').log(missing);
  return Boolean(missing.length);
}

function getOrigins(permissions: domainType[]) {
  return permissions.filter(perm => isValidPattern(perm.domain)).map(perm => perm.domain);
}

export async function requestPermissions(permissions: domainType[]) {
  if (!sessionSupportsPermissions()) throw new Error('BadPermissionSession');
  return new Promise(resolve => {
    con.m('Request Permissions').log(getOrigins(permissions));
    chrome.permissions.request(
      {
        permissions: ['scripting'],
        origins: getOrigins(permissions),
      },
      granted => {
        if (!granted) utils.flashm('Requesting the permissions failed', { error: true });
        resolve(null);
      },
    );
  });
}

export function sessionSupportsPermissions() {
  return typeof chrome.permissions !== 'undefined';
}

export async function checkPermissions(permissions: domainType[]): Promise<boolean> {
  if (!sessionSupportsPermissions()) throw new Error('BadPermissionSession');
  return new Promise(resolve => {
    chrome.permissions.contains(
      {
        permissions: ['scripting'],
        origins: getOrigins(permissions),
      },
      result => {
        resolve(result);
      },
    );
  });
}

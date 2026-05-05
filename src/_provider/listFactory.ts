import { listElement } from './listAbstract';
import { UserList as TmdbList } from './TMDB/list';

export async function getList(...args) {
  const list = getListObj(args);
  return list;
}

export function getOnlyList(...args) {
  return getListObj(args);
}

export function getListbyType(syncMode: string, args = []) {
  return getListObj(args);
}

function getListObj(args) {
  const [status, listType, sorting] = args;
  return new TmdbList(status, listType || 'movie', sorting);
}

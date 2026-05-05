import { ref, watch } from 'vue';
import { Cache } from '../../utils/Cache';
import { localStore } from '../../utils/localStore';
import { status } from '../../_provider/definitions';

const STORAGE_KEY = 'VUE-TMDB-SYNC-V2';
const typeContext = ref('movie');
const stateContext = ref(1);

export function setTypeContext(value: 'movie' | 'tv') {
  if (value === 'movie') {
    typeContext.value = 'movie';
  } else if (value === 'tv') {
    typeContext.value = 'tv';
  } else {
    throw `${value} not a valid State Context`;
  }
}

export function getTypeContext() {
  return typeContext;
}

export function setStateContext(value: number) {
  if (
    ![
      status.NoState,
      status.Watching,
      status.Completed,
      status.Onhold,
      status.Dropped,
      status.PlanToWatch,
      status.All,
      status.Rewatching,
      status.Considering,
    ].includes(value)
  ) {
    throw new Error(`${value} not a valid State`);
  }
  stateContext.value = value;
}

export function getStateContext() {
  return stateContext;
}

init();
async function init() {
  const cache = new Cache('stateContext', 14 * 24 * 60 * 60 * 1000);
  if (await cache.hasValue()) {
    const curContext = await cache.getValue();
    if (curContext.stateContext) setStateContext(curContext.stateContext);
    if (curContext.typeContext) setTypeContext(curContext.typeContext);
  }
  watch([typeContext, stateContext], () => {
    cache.setValue({
      stateContext: stateContext.value,
      typeContext: typeContext.value,
    });
  });
}

export function getUrlObj() {
  return JSON.parse(localStore.getItem(STORAGE_KEY) || 'null');
}

export function setUrlObj(url: string) {
  localStore.setItem(STORAGE_KEY, JSON.stringify({ url, timestamp: Date.now() }));
}

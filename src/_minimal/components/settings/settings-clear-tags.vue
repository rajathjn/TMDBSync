<template>
  <Card class="clear-tags">
    <Header :spacer="true">This script removes all tmdbsync::xxxxx:: from your list.</Header>
    <FormButton v-if="!running" color="primary" @click="cleanTags()"
      >Clean Up TMDBSync Tags</FormButton
    >
    <div v-else-if="!done">
      <Section spacer="half">
        <FormButton :animation="false">
          Movie:
          {{ !movieList.length ? 'loading' : `${movieLength - movieList.length}/${movieLength}` }}
        </FormButton>
      </Section>
      <FormButton :animation="false">
        TV:
        {{ !tvList.length ? 'loading' : `${tvLength - tvList.length}/${tvLength}` }}
      </FormButton>
    </div>
    <div v-else>
      <FormButton :animation="false" color="secondary"> Done </FormButton>
    </div>
  </Card>
</template>

<script lang="ts" setup>
import { Ref, ref } from 'vue';
import { getOnlyList } from '../../../_provider/listFactory';
import { getSingle } from '../../../_provider/singleFactory';
import Card from '../card.vue';
import FormButton from '../form/form-button.vue';
import Header from '../header.vue';
import Section from '../section.vue';

defineProps({
  title: {
    type: String,
    required: true,
  },
});

const running = ref(false);
const done = ref(false);

const movieLength = ref(0);
const tvLength = ref(0);
const movieList = ref([]);
const tvList = ref([]);

async function removeTags(url) {
  const entryClass = getSingle(url);
  return entryClass
    .update()
    .then(() => {
      entryClass.cleanTags();
      return entryClass.sync();
    })
    .catch(e => {
      con.error(e);
    });
}

function getList(type) {
  const listProvider = getOnlyList(7, type);
  return listProvider
    .getCompleteList()
    .then(list => {
      return list;
    })
    .catch(e => {
      con.error(e);
      throw listProvider.errorMessage(e);
    });
}

async function clean(
  type: 'movie' | 'tv',
  lengthVariable: Ref<number>,
  listVariable: Ref<any[]>,
) {
  listVariable.value = await getList(type);
  lengthVariable.value = listVariable.value.length;

  while (listVariable.value.length) {
    const item = listVariable.value.pop()!;
    const streamUrl = utils.getUrlFromTags(item.tags);

    if (typeof streamUrl !== 'undefined') {
      console.log(streamUrl);
      await removeTags(item.url);
    }
  }
}

async function cleanTags() {
  running.value = true;
  await clean('movie', movieLength, movieList);
  await clean('tv', tvLength, tvList);
  done.value = true;
}
</script>

<style lang="less" scoped>
@import '../../less/_globals.less';
.clear-tags {
  margin: @spacer-half 0;
}
</style>

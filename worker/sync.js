import { EMBEDDING_MODEL } from './config.js';

const EMBED_BATCH = 50;
const DELETE_BATCH = 100;

export function embedText({ modName, title, section, text }) {
  return `${modName} › ${title} › ${section}\n${text}`;
}

export function planSync(chunks, indexed) {
  const ids = new Set(chunks.map((chunk) => chunk.id));
  return {
    upsert: chunks.filter((chunk) => indexed[chunk.id] !== chunk.hash),
    remove: Object.keys(indexed).filter((id) => !ids.has(id)),
  };
}

function batches(items, size) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

export async function syncIndex(env) {
  const chunks = await (await env.ASSETS.fetch('https://modroll.studio/docs-chunks.json')).json();
  const key = `indexed:${env.VECTORIZE_INDEX}`;
  const saved = (await env.STATE.get(key)) ?? '{}';
  const indexed = JSON.parse(saved);
  const { upsert, remove } = planSync(chunks, indexed);

  try {
    for (const batch of batches(upsert, EMBED_BATCH)) {
      const { data } = await env.AI.run(EMBEDDING_MODEL, { text: batch.map(embedText) });
      await env.VECTORIZE.upsert(batch.map((chunk, i) => ({ id: chunk.id, values: data[i], metadata: chunk })));
      for (const chunk of batch) indexed[chunk.id] = chunk.hash;
    }
    for (const batch of batches(remove, DELETE_BATCH)) {
      await env.VECTORIZE.deleteByIds(batch);
      for (const id of batch) delete indexed[id];
    }
  } finally {
    const state = JSON.stringify(indexed);
    if (state !== saved) await env.STATE.put(key, state);
  }

  console.log(`docs index: upserted ${upsert.length}, removed ${remove.length}`);
  return { upserted: upsert.length, removed: remove.length };
}

import { createServer } from 'vite';

export async function loadMods() {
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  try {
    return (await server.ssrLoadModule('/src/data/mods.js')).default;
  } finally {
    await server.close();
  }
}

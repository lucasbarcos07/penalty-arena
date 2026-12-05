import { loadConfig } from './config';
import { MemoryRepository, SupabaseRepository, SupabaseVerifier } from './repo';
import { createGameServer } from './server';

const cfg = loadConfig();
if (!cfg.supabaseSecretKey) {
  console.warn('[aviso] Falta SUPABASE_SECRET_KEY: las partidas NO se guardarán y los perfiles no se pueden leer.');
}
const verifier = new SupabaseVerifier(cfg.supabaseUrl, cfg.supabasePublishableKey);
const repo = cfg.supabaseSecretKey ? new SupabaseRepository(cfg.supabaseUrl, cfg.supabaseSecretKey) : new MemoryRepository();

const server = createGameServer(cfg, verifier, repo);
const port = await server.listen();
console.log(`PENALTY ARENA · servidor de partidas escuchando en el puerto ${port}`);

const shutdown = async () => {
  await server.close();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

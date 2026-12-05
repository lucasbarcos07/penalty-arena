import { BOT_LEVEL_SKILL, createPlayerModel, type BotLevel, type PlayerModel } from '@pa/game-engine';

/**
 * Lo que el bot aprendió de este jugador y su habilidad adaptativa actual.
 * Se guarda en el dispositivo (por usuario o invitado). Las partidas contra bots
 * NO suman a rankings, por eso no se guardan en el servidor.
 */
export interface BotProfile {
  model: PlayerModel;
  skill: number;
  matches: number;
  wins: number;
}

const key = (userId: string | null) => `pa.bot.${userId ?? 'invitado'}`;

export function loadBotProfile(userId: string | null): BotProfile {
  try {
    const raw = localStorage.getItem(key(userId));
    if (raw) {
      const v = JSON.parse(raw) as BotProfile;
      if (v?.model?.version === 1 && typeof v.skill === 'number') return v;
    }
  } catch {
    /* sin almacenamiento */
  }
  return { model: createPlayerModel(), skill: BOT_LEVEL_SKILL.intermedio, matches: 0, wins: 0 };
}

export function saveBotProfile(userId: string | null, p: BotProfile): void {
  try {
    localStorage.setItem(key(userId), JSON.stringify(p));
  } catch {
    /* sin almacenamiento */
  }
}

export const LEVEL_LABEL: Record<BotLevel, string> = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
  experto: 'Experto',
};

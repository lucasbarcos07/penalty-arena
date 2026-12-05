import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sanitizeGear, sanitizeLook, type PlayerGear, type DiveDecision, type EndReason, type OnlineOutcome, type PlayerLook, type ShotDecision } from '@pa/shared';

export interface PlayerProfile {
  userId: string;
  username: string | null;
  avatarId: string;
  clubId: string | null;
  kit: 'home' | 'away';
  /** Invitado sin cuenta: sus partidas no se registran ni suman puntos. */
  guest: boolean;
  look: PlayerLook;
  /** Temporadas ganadas. */
  titles: number;
  gear: PlayerGear;
}

export interface SaveResult {
  xp: [number, number];
  /** Puntos de ranking de cada jugador (null si la partida no sumó puntos). */
  points: [number, number] | null;
  coins: [number, number] | null;
}

export interface KickLog {
  kickIndex: number;
  shooter: 0 | 1;
  shot: ShotDecision | null;
  keeper: DiveDecision;
  seed: number;
  outcome: OnlineOutcome;
  suddenDeath: boolean;
}

export interface MatchRecord {
  matchId: string;
  players: [PlayerProfile, PlayerProfile];
  kicks: KickLog[];
  score: [number, number];
  winner: 0 | 1 | null;
  reason: EndReason;
  startedAt: Date;
  endedAt: Date;
}

export interface AuthVerifier {
  /** Devuelve el id del usuario si el token de sesión es válido. */
  verify(token: string): Promise<string | null>;
}

export interface MatchRepository {
  getProfile(userId: string): Promise<PlayerProfile | null>;
  /** Registra la partida y actualiza estadísticas, ranking y puntos de hinchada. */
  saveMatch(m: MatchRecord): Promise<SaveResult>;
}

/** Verifica el token con Supabase Auth (no necesita la clave secreta). */
export class SupabaseVerifier implements AuthVerifier {
  private client: SupabaseClient;
  constructor(url: string, publishableKey: string) {
    this.client = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  async verify(token: string): Promise<string | null> {
    if (!token || token.length > 4096) return null;
    const { data, error } = await this.client.auth.getUser(token);
    return error || !data.user ? null : data.user.id;
  }
}

/** Acceso a datos con la clave secreta (solo servidor). */
export class SupabaseRepository implements MatchRepository {
  private admin: SupabaseClient;
  constructor(url: string, secretKey: string) {
    this.admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async getProfile(userId: string): Promise<PlayerProfile | null> {
    const { data, error } = await this.admin
      .from('profiles')
      .select('id,username,avatar_id,favorite_club_id,preferred_kit,skin_tone,hair_style,hair_color,shirt_name,equipped_kit,equipped_boots,equipped_celebration,equipped_ball,player_statistics(season_titles)')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return null;
    const st = (data as { player_statistics?: { season_titles?: number } | { season_titles?: number }[] | null }).player_statistics;
    const titles = (Array.isArray(st) ? st[0]?.season_titles : st?.season_titles) ?? 0;
    return {
      titles,
      gear: sanitizeGear({
        kit: data.equipped_kit as string | null,
        boots: data.equipped_boots as string | null,
        celebration: data.equipped_celebration as string | null,
        ball: data.equipped_ball as string | null,
      }),
      userId: data.id as string,
      username: data.username as string | null,
      avatarId: data.avatar_id as string,
      clubId: data.favorite_club_id as string | null,
      kit: data.preferred_kit as 'home' | 'away',
      guest: false,
      look: sanitizeLook({
        skin: data.skin_tone as string,
        hairStyle: data.hair_style as string,
        hairColor: data.hair_color as string,
        shirtName: data.shirt_name as string | null,
      }),
    };
  }

  async saveMatch(m: MatchRecord): Promise<SaveResult> {
    if (m.players.some((p) => p.guest)) throw new Error('Las partidas con invitados no se registran');
    const { data, error } = await this.admin.rpc('record_online_match', {
      payload: {
        match_id: m.matchId,
        player1_id: m.players[0].userId,
        player2_id: m.players[1].userId,
        player1_club: m.players[0].clubId,
        player2_club: m.players[1].clubId,
        score1: m.score[0],
        score2: m.score[1],
        winner: m.winner,
        end_reason: m.reason,
        started_at: m.startedAt.toISOString(),
        ended_at: m.endedAt.toISOString(),
        kicks: m.kicks.map((k) => ({
          kick_index: k.kickIndex,
          shooter: k.shooter,
          shot: k.shot,
          keeper: k.keeper,
          seed: k.seed,
          outcome: k.outcome,
          sudden_death: k.suddenDeath,
        })),
      },
    });
    if (error) throw new Error(`No se pudo guardar la partida: ${error.message}`);
    const r = data as { xp1: number; xp2: number; points1?: number; points2?: number; coins1?: number; coins2?: number; ranked?: boolean };
    return {
      xp: [r.xp1 ?? 0, r.xp2 ?? 0],
      points: r.ranked ? [r.points1 ?? 0, r.points2 ?? 0] : null,
      coins: r.ranked ? [r.coins1 ?? 0, r.coins2 ?? 0] : null,
    };
  }
}

/** Implementaciones en memoria para pruebas y desarrollo sin base de datos. */
export class MemoryRepository implements MatchRepository {
  profiles = new Map<string, PlayerProfile>();
  matches: MatchRecord[] = [];
  async getProfile(userId: string) {
    return this.profiles.get(userId) ?? null;
  }
  async saveMatch(m: MatchRecord): Promise<SaveResult> {
    if (m.players.some((p) => p.guest)) throw new Error('Las partidas con invitados no se registran');
    this.matches.push(m);
    const d = m.winner === null ? 0 : 16;
    return {
      xp: [m.winner === 0 ? 30 : 10, m.winner === 1 ? 30 : 10],
      points: [m.winner === 0 ? d : -d, m.winner === 1 ? d : -d],
      coins: [m.winner === 0 ? 10 : 4, m.winner === 1 ? 10 : 4],
    };
  }
}

export class TokenTableVerifier implements AuthVerifier {
  constructor(private tokens: Map<string, string>) {}
  async verify(token: string) {
    return this.tokens.get(token) ?? null;
  }
}

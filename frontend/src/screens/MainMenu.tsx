import { Avatar } from '../auth/Avatar';
import { myClubChoice, useSession } from '../auth/session';
import { useClubs } from '../clubs/clubsStore';
import { Crest } from '../clubs/Crest';
import { WithStars } from '../clubs/TitleStars';
import { useGame } from '../game/store';
import { FullscreenButton, MenuButton } from '../ui/components';
import { Icon } from '../ui/Icons';
import { Logo } from '../ui/Logo';

const I = {
  local: <Icon name="versus" />,
  train: <Icon name="target" />,
  online: <Icon name="globe" />,
  bot: <Icon name="bot" />,
  cup: <Icon name="trophy" />,
  league: <Icon name="updown" />,
  fans: <Icon name="flag" />,
  custom: <Icon name="shirt" />,
  profile: <Icon name="user" />,
  gear: <Icon name="gear" />,
  bolt: <Icon name="bolt" />,
  shop: <Icon name="bag" />,
};

function ProfileCard() {
  const session = useSession();
  const goTo = useGame((s) => s.goTo);
  const openClubs = useGame((s) => s.openClubs);
  const choice = myClubChoice(session);
  const club = useClubs((s) => s.byId(choice.clubId));
  const { profile, stats, ready } = session;
  const xpInLevel = (stats?.experience ?? 0) % 100;

  return (
    <aside className="profile-card" data-testid="profile-card">
      <button type="button" className="profile-card__main" onClick={() => goTo(profile ? 'profile' : 'auth')} data-testid="profile-card-open">
        {profile ? <Avatar id={profile.avatar_id} size={50} /> : <span className="profile-card__avatar" aria-hidden="true">?</span>}
        <span className="profile-card__body">
          <span className="profile-card__name" data-testid="profile-card-name">
            {profile ? (profile.username ?? 'Completá tu perfil') : 'INVITADO'}
          </span>
          {profile ? (
            <>
              <span className="profile-card__stats">
                <span>NIVEL <b>{stats?.level ?? 1}</b></span>
                <span>{stats?.experience ?? 0} XP</span>
                <span title="Se canjean en la tienda (próximamente)" data-testid="profile-coins"><i className="coin" aria-hidden="true" /><b>{stats?.coins ?? 0}</b></span>
              </span>
              <span className="xp-bar" aria-label={`${xpInLevel} de 100 XP para el próximo nivel`}>
                <span style={{ width: `${xpInLevel}%` }} />
              </span>
            </>
          ) : (
            <span className="profile-card__hint">{ready ? 'Iniciá sesión o creá tu cuenta' : 'Conectando…'}</span>
          )}
        </span>
      </button>
      <button type="button" className="profile-card__club" onClick={() => openClubs('menu')} data-testid="btn-my-club" title="Seleccionar club">
        <WithStars count={stats?.season_titles ?? 0} size={10}>
          {club ? <Crest club={club} size={40} /> : <span className="profile-card__noclub">+</span>}
        </WithStars>
        <span>{club ? club.code : 'CLUB'}</span>
      </button>
    </aside>
  );
}

export function MainMenu() {
  const openSetup = useGame((s) => s.openSetup);
  const goTo = useGame((s) => s.goTo);
  const setSettingsOpen = useGame((s) => s.setSettingsOpen);
  const openRanking = useGame((s) => s.openRanking);
  const openCharacter = useGame((s) => s.openCharacter);
  const profile = useSession((s) => s.profile);

  return (
    <div className="screen menu" data-testid="main-menu">
      <div className="menu__top">
        <Logo />
        <ProfileCard />
        <FullscreenButton />
      </div>

      <nav className="menu__grid" aria-label="Menú principal">
        <div className="menu__primary">
          <MenuButton variant="primary" icon={I.bot} label="JUGAR CONTRA BOT" sub="Un rival que aprende cómo jugás" onClick={() => openSetup('bot')} testId="btn-bot" />
          <MenuButton variant="primary" icon={I.local} label="PARTIDA LOCAL" sub="1 vs 1 en el mismo dispositivo" onClick={() => openSetup('local')} testId="btn-local" />
        </div>
        <div className="menu__secondary">
          <MenuButton icon={I.train} label="ENTRENAMIENTO" sub="Dirección, potencia, efecto, atajadas" onClick={() => openSetup('practice')} testId="btn-training" />
          <MenuButton icon={I.profile} label="PERFIL" sub={profile ? 'Tu cuenta y tu club' : 'Iniciar sesión'} onClick={() => goTo(profile ? 'profile' : 'auth')} testId="btn-profile" />
          <MenuButton icon={I.online} label="JUGAR ONLINE" sub={profile ? 'Contra otros jugadores · suma puntos' : 'Contra otros jugadores · también sin cuenta'} onClick={() => goTo('online')} testId="btn-online" />
          <MenuButton icon={I.cup} label="TABLA GENERAL" sub="Ranking de jugadores · premios a los primeros" onClick={() => openRanking('players')} testId="btn-ranking" />
          <MenuButton icon={I.bolt} label="COMPETIR" stage={7} testId="btn-compete" />
          <MenuButton icon={I.league} label="LIGAS" stage={6} testId="btn-leagues" />
          <MenuButton icon={I.fans} label="HINCHADAS" sub="Ranking de clubes por puntos" onClick={() => openRanking('clubs')} testId="btn-fans" />
          <MenuButton icon={I.shop} label="TIENDA" sub="Camisetas, botines, festejos y más" onClick={() => goTo('shop')} testId="btn-shop" />
          <MenuButton icon={I.custom} label="TU JUGADOR" sub={profile ? 'Piel, peinado y nombre' : 'Iniciá sesión para crearlo'} onClick={() => openCharacter('menu')} testId="btn-custom" />
          <MenuButton icon={I.gear} label="AJUSTES" sub="Gráficos y sonido" onClick={() => setSettingsOpen(true)} testId="btn-settings" />
        </div>
      </nav>

      <footer className="menu__footer">
        <span>Versión 0.8 · Etapas 1 a 5, temporadas y tienda</span>
        <span>Escudos y camisetas: diseños originales inspirados en los colores de cada club. No son oficiales.</span>
      </footer>
    </div>
  );
}

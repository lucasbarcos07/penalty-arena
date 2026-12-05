import { useGame } from '../game/store';
import { MenuButton } from '../ui/components';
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
};

export function MainMenu() {
  const openSetup = useGame((s) => s.openSetup);
  const setSettingsOpen = useGame((s) => s.setSettingsOpen);

  return (
    <div className="screen menu" data-testid="main-menu">
      <div className="menu__top">
        <Logo />
        <aside className="profile-card" data-testid="profile-card">
          <div className="profile-card__avatar" aria-hidden="true">?</div>
          <div className="profile-card__body">
            <span className="profile-card__name">INVITADO</span>
            <span className="profile-card__hint">
              Cuenta, nivel, experiencia, monedas y club llegan en la Etapa 2.
            </span>
          </div>
        </aside>
      </div>

      <nav className="menu__grid" aria-label="Menú principal">
        <div className="menu__primary">
          <MenuButton
            variant="primary"
            icon={I.local}
            label="PARTIDA LOCAL"
            sub="1 vs 1 en el mismo dispositivo"
            onClick={() => openSetup('local')}
            testId="btn-local"
          />
          <MenuButton
            variant="primary"
            icon={I.train}
            label="ENTRENAMIENTO"
            sub="Práctica de pateo · arquero básico"
            onClick={() => openSetup('practice')}
            testId="btn-training"
          />
        </div>
        <div className="menu__secondary">
          <MenuButton icon={I.online} label="JUGAR ONLINE" stage={3} testId="btn-online" />
          <MenuButton icon={I.bot} label="JUGAR CONTRA BOT" stage={4} testId="btn-bot" />
          <MenuButton icon={I.cup} label="COMPETIR" stage={7} testId="btn-compete" />
          <MenuButton icon={I.league} label="LIGAS" stage={6} testId="btn-leagues" />
          <MenuButton icon={I.fans} label="HINCHADAS" stage={5} testId="btn-fans" />
          <MenuButton icon={I.custom} label="PERSONALIZACIÓN" stage={8} testId="btn-custom" />
          <MenuButton icon={I.profile} label="PERFIL" stage={2} testId="btn-profile" />
          <MenuButton icon={I.gear} label="AJUSTES" sub="Calidad gráfica" onClick={() => setSettingsOpen(true)} testId="btn-settings" />
        </div>
      </nav>

      <footer className="menu__footer">
        <span>Versión 0.1 · Etapa 1</span>
        <span>Camisetas: diseños originales inspirados en los colores de cada club. No son oficiales.</span>
      </footer>
    </div>
  );
}

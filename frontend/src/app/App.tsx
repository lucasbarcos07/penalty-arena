import { useEffect } from 'react';
import { useSession } from '../auth/session';
import { useClubs } from '../clubs/clubsStore';
import { useGame } from '../game/store';
import { GameCanvas } from '../scene/GameCanvas';
import { AuthScreen } from '../screens/AuthScreen';
import { AwardsModal } from '../screens/AwardsModal';
import { CharacterScreen } from '../screens/CharacterScreen';
import { ClubSelectScreen } from '../screens/ClubSelectScreen';
import { MainMenu } from '../screens/MainMenu';
import { MatchScreen } from '../screens/MatchScreen';
import { OnlineScreen } from '../screens/OnlineScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { RankingScreen } from '../screens/RankingScreen';
import { SettingsModal } from '../screens/SettingsModal';
import { ShopScreen } from '../screens/ShopScreen';
import { DailyBonusToast } from '../screens/DailyBonusToast';
import { SetupScreen } from '../screens/SetupScreen';
import { TrainingScreen } from '../screens/TrainingScreen';

export function App() {
  const screen = useGame((s) => s.screen);
  const goTo = useGame((s) => s.goTo);
  const profile = useSession((s) => s.profile);
  const ready = useSession((s) => s.ready);

  useEffect(() => {
    void useClubs.getState().load();
    void useSession.getState().init();
  }, []);

  // El perfil requiere sesión: si se cierra, volvemos al menú.
  useEffect(() => {
    if (ready && screen === 'profile' && !profile) goTo('menu');
  }, [ready, screen, profile, goTo]);

  return (
    <div className={`app app--${screen}`}>
      <GameCanvas />
      <div className="vignette" aria-hidden="true" />
      <div className="ui-layer">
        {screen === 'menu' && <MainMenu />}
        {screen === 'setup' && <SetupScreen />}
        {screen === 'training' && <TrainingScreen />}
        {screen === 'match' && <MatchScreen />}
        {screen === 'clubs' && <ClubSelectScreen />}
        {screen === 'online' && <OnlineScreen />}
        {screen === 'auth' && <AuthScreen />}
        {screen === 'profile' && <ProfileScreen />}
        {screen === 'ranking' && <RankingScreen />}
        {screen === 'character' && <CharacterScreen />}
        {screen === 'shop' && <ShopScreen />}
        <SettingsModal />
        <AwardsModal />
        <DailyBonusToast />
      </div>
    </div>
  );
}

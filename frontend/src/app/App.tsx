import { useGame } from '../game/store';
import { GameCanvas } from '../scene/GameCanvas';
import { MainMenu } from '../screens/MainMenu';
import { MatchScreen } from '../screens/MatchScreen';
import { SettingsModal } from '../screens/SettingsModal';
import { SetupScreen } from '../screens/SetupScreen';

export function App() {
  const screen = useGame((s) => s.screen);
  return (
    <div className={`app app--${screen}`}>
      <GameCanvas />
      <div className="vignette" aria-hidden="true" />
      <div className="ui-layer">
        {screen === 'menu' && <MainMenu />}
        {screen === 'setup' && <SetupScreen />}
        {screen === 'match' && <MatchScreen />}
        <SettingsModal />
      </div>
    </div>
  );
}

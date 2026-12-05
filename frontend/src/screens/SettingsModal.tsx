import { engine, useSound } from '../audio/sound';
import { useGame } from '../game/store';
import type { QualityLevel } from '../quality/quality';
import { Modal } from '../ui/components';

const OPTIONS: { level: QualityLevel; title: string; desc: string }[] = [
  { level: 'bajo', title: 'BAJA', desc: 'Sin sombras, menos público. Para celulares y equipos modestos.' },
  { level: 'medio', title: 'MEDIA', desc: 'Sombras y público moderado. Recomendada para la mayoría.' },
  { level: 'alto', title: 'ALTA', desc: 'Máxima resolución y estadio lleno. Para equipos potentes.' },
];

export function SettingsModal() {
  const open = useGame((s) => s.settingsOpen);
  const quality = useGame((s) => s.quality);
  const setQuality = useGame((s) => s.setQuality);
  const close = useGame((s) => s.setSettingsOpen);
  const sound = useSound();
  if (!open) return null;
  return (
    <Modal testId="settings">
      <h2 className="modal__title">AJUSTES</h2>
      <p className="modal__text">Calidad gráfica</p>
      <div className="quality-options" role="radiogroup" aria-label="Calidad gráfica">
        {OPTIONS.map((o) => (
          <button
            key={o.level}
            type="button"
            role="radio"
            aria-checked={quality === o.level}
            className={`quality-option ${quality === o.level ? 'is-active' : ''}`}
            onClick={() => setQuality(o.level)}
            data-testid={`quality-${o.level}`}
          >
            <strong>{o.title}</strong>
            <span>{o.desc}</span>
          </button>
        ))}
      </div>
      <p className="modal__text">Sonido</p>
      <div className="sound-settings">
        <button
          type="button"
          className={`pick-chip ${sound.muted ? '' : 'is-active'}`}
          onClick={() => sound.toggleMute()}
          aria-pressed={!sound.muted}
          data-testid="sound-toggle"
        >
          {sound.muted ? 'SONIDO APAGADO' : 'SONIDO ENCENDIDO'}
        </button>
        <label className="sound-settings__volume">
          <span>Volumen</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round((sound.muted ? 0 : sound.volume) * 100)}
            onChange={(e) => sound.setVolume(Number(e.target.value) / 100)}
            onPointerUp={() => engine.kick(0.5)}
            aria-label="Volumen"
            data-testid="sound-volume"
          />
        </label>
      </div>
      <div className="modal__actions">
        <button type="button" className="btn btn--primary" onClick={() => close(false)}>
          LISTO
        </button>
      </div>
    </Modal>
  );
}

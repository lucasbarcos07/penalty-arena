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
      <div className="modal__actions">
        <button type="button" className="btn btn--primary" onClick={() => close(false)}>
          LISTO
        </button>
      </div>
    </Modal>
  );
}

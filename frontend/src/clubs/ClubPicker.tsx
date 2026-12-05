import { useState } from 'react';
import { Modal } from '../ui/components';
import { ClubGrid } from './ClubGrid';
import { useClubs } from './clubsStore';
import { Crest } from './Crest';

/** Campo de formulario para elegir club: muestra escudo y nombre, abre la grilla en un modal. */
export function ClubPickerField({
  value,
  onChange,
  label,
  testId,
}: {
  value: string;
  onChange: (id: string) => void;
  label: string;
  testId: string;
}) {
  const club = useClubs((s) => s.byId(value));
  const [open, setOpen] = useState(false);
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <button type="button" className="club-field" onClick={() => setOpen(true)} data-testid={testId}>
        {club && <Crest club={club} size={34} />}
        <span className="club-field__name">{club?.name ?? 'Elegir club'}</span>
        <span className="club-field__change">CAMBIAR</span>
      </button>
      {open && (
        <Modal top testId={`${testId}-modal`}>
          <div className="picker-modal">
            <header className="picker-modal__header">
              <h3 className="modal__title">{label.toUpperCase()}</h3>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => setOpen(false)}>CERRAR</button>
            </header>
            <ClubGrid
              compact
              selectedId={value}
              onSelect={(c) => {
                onChange(c.id);
                setOpen(false);
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

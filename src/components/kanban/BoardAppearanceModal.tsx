
import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '../ui/Modal';
import '../../css/BoardAppearance.css';

const colors = [
  { name: 'Azul XP', hex: '#dbe7f7' },
  { name: 'Verde', hex: '#dcebd5' },
  { name: 'Amarelo', hex: '#f5e9c8' },
  { name: 'Lilás', hex: '#e8ddf4' },
  { name: 'Rosa', hex: '#f4dce1' },
  { name: 'Turquesa', hex: '#dcecea' },
  { name: 'Cinza', hex: '#e5e7eb' },
  { name: 'Escuro', hex: '#303c50' },
];

interface BoardAppearanceModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialName?: string;
  initialColor?: string;
  onClose: () => void;
  onSave: (data: {
    name: string;
    colorHex: string;
  }) => Promise<void>;
}

export function BoardAppearanceModal({
  isOpen,
  mode,
  initialName = '',
  initialColor = '#dbe7f7',
  onClose,
  onSave,
}: BoardAppearanceModalProps) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setColor(/^#[0-9a-f]{6}$/i.test(initialColor)
        ? initialColor
        : '#dbe7f7');
      setError('');
    }
  }, [isOpen, initialName, initialColor]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const cleanName = name.trim();

    if (cleanName.length < 3 || cleanName.length > 30) {
      setError('O nome deve ter entre 3 e 30 caracteres.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await onSave({
        name: cleanName,
        colorHex: color,
      });

      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o quadro.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      title={mode === 'create' ? 'Criar novo quadro' : 'Personalizar quadro'}
      onClose={onClose}
      size="lg"
      busy={saving}
    >
      <form className="board-appearance-form" onSubmit={handleSubmit}>

        <div className="appearance-field">
          <label htmlFor="board-name">Nome do quadro *</label>

          <input
            id="board-name"
            value={name}
            maxLength={30}
            disabled={saving}
            placeholder="Digite o nome do quadro"
            onChange={event => setName(event.target.value)}
            data-autofocus
            required
          />

          <small>{name.length}/30 caracteres</small>
        </div>

        <div className="appearance-field">
          <label>Cor de fundo</label>

          <div className="board-color-palette">
            {colors.map(item => (
              <button
                key={item.hex}
                type="button"
                className="board-color-option"
                aria-pressed={color === item.hex}
                disabled={saving}
                onClick={() => setColor(item.hex)}
              >
                <span
                  className={`board-color-swatch ${color === item.hex ? 'selected' : ''}`}
                  style={{ backgroundColor: item.hex }}
                >
                  {color === item.hex && '✓'}
                </span>

                <span>{item.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="appearance-field">
          <label htmlFor="custom-board-color">
            Cor personalizada
          </label>

          <div className="board-custom-color">
            <input
              id="custom-board-color"
              type="color"
              value={color}
              disabled={saving}
              onChange={event => setColor(event.target.value)}
            />

            <strong>{color.toUpperCase()}</strong>

            <button
              type="button"
              disabled={saving}
              onClick={() => setColor('#dbe7f7')}
            >
              Restaurar padrão
            </button>
          </div>
        </div>

        <div className="appearance-field">
          <label>Prévia do quadro</label>

          <div
            className="board-appearance-preview"
            style={{ backgroundColor: color }}
          >
            <div className="appearance-preview-title">
              📋 {name || 'Meu novo quadro'}
            </div>

            <div className="appearance-preview-columns">
              {['A fazer', 'Em andamento', 'Concluído'].map((column, index) => (
                <div className="appearance-preview-column" key={column}>

                  <div className="appearance-preview-heading">
                    {column}
                  </div>

                  <div className="appearance-preview-card">
                    {['Nova tarefa', 'Em desenvolvimento', 'Tarefa finalizada'][index]}
                  </div>

                  {index === 0 && (
                    <div className="appearance-preview-card">
                      Outra tarefa
                    </div>
                  )}

                </div>
              ))}
            </div>
          </div>

          <small>Prévia ilustrativa da aparência do quadro.</small>
        </div>

        {error && (
          <p className="appearance-error" role="alert">
            {error}
          </p>
        )}

        <div className="appearance-actions">
          <button type="button" disabled={saving} onClick={onClose}>
            Cancelar
          </button>

          <button type="submit" disabled={saving || name.trim().length < 3}>
            {saving
              ? 'Salvando...'
              : mode === 'create'
                ? 'Criar quadro'
                : 'Salvar alterações'}
          </button>
        </div>

      </form>
    </Modal>
  );
}

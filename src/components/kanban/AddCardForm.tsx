import { useState, type FormEvent } from "react";
import { useBoard } from "../../hooks/useBoard";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";

interface AddCardFormProps {
  columnId: string;
  onClose: () => void;
}

export function AddCardForm({ columnId, onClose }: AddCardFormProps) {
  const { addTask } = useBoard();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();

    if (!cleanTitle) {
      setError("Informe um título para a tarefa.");
      return;
    }

    setSubmitting(true);
    try {
      await addTask(columnId, {
        title: cleanTitle,
        description: description.trim(),
        taskGroupId: columnId,
      });
      setTitle("");
      setDescription("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar tarefa.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="xp-add-card-form" onSubmit={handleSubmit}>
      <label className="xp-form-label">
        <span>Titulo da Tarefa</span>
        <Input
          type="text"
          placeholder="Ex: Implementar autenticação"
          value={title}
          disabled={submitting}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>

      <label className="xp-form-label">
        <span>Descrição (opcional)</span>
        <textarea
          className="xp-textarea"
          rows={2}
          placeholder="Detalhes da tarefa..."
          value={description}
          disabled={submitting}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>

      {error && <p className="xp-form-error">{error}</p>}

      <div className="xp-add-card-form__footer">
        <Button type="submit" disabled={submitting}>
          {submitting ? "Adicionando..." : "Criar Card"}
        </Button>

        <Button
          type="button"
          className="xp-secondary-btn"
          disabled={submitting}
          onClick={onClose}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}

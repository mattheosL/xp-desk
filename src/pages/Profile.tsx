import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  CalendarIcon,
  CheckStatIcon,
  ClipboardStatIcon,
  DefaultAvatarSvg,
  FolderStatIcon,
  GearIcon,
  InfoCircleIcon,
  KeyIcon,
  PencilIcon,
  ProfileHeaderIcon,
  SmallUserIcon,
  StarIcon,
  StatsBarIcon,
} from "../components/profile/ProfileIcons";
import { useAuth } from "../hooks/useAuth";

//import { writeSession } from "../utils/storage";
import "../css/Profile.css";


type MessageType = "success" | "error" | "";

interface FeedbackMessage {
  text: string;
  type: MessageType;
}

export function Profile() {
  const { user, updateProfile, changePassword } = useAuth();

  const [activeTab, setActiveTab] = useState<"personal" | "settings">(
    "personal",
  );
  const [username, setUsername] = useState(user?.username ?? "visitante");
  const [email, setEmail] = useState(user?.email ?? "visitante@exemplo.com");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [compactCards, setCompactCards] = useState(false);
  const [confirmBeforeAction, setConfirmBeforeAction] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [profileMessage, setProfileMessage] = useState<FeedbackMessage>({
    text: "",
    type: "",
  });

  const [passwordMessage, setPasswordMessage] = useState<FeedbackMessage>({
    text: "",
    type: "",
  });

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user && !editing) {
      setUsername(user.username);
      setEmail(user.email);
    }
  }, [user, editing]);

  function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;

    const previewUrl = URL.createObjectURL(file);
    setAvatarUrl(previewUrl);
  }

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileMessage({ text: "", type: "" });

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!user) {
      setProfileMessage({
        text: "Usuário não autenticado.",
        type: "error",
      });
      return;
    }

    if (cleanUsername.length < 3 || cleanUsername.length > 10) {
      setProfileMessage({
        text: "O nome deve ter entre 3 e 10 caracteres.",
        type: "error",
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setProfileMessage({
        text: "Informe um e-mail válido.",
        type: "error",
      });
      return;
    }

    setIsSavingProfile(true);

    try {
      await updateProfile({
        username: cleanUsername,
        email: cleanEmail,
      });

      setUsername(cleanUsername);
      setEmail(cleanEmail);
      setEditing(false);

      setProfileMessage({
        text: "Dados atualizados com sucesso!",
        type: "success",
      });
    } catch (err) {
      setProfileMessage({
        text:
          err instanceof Error
            ? err.message
            : "Erro ao atualizar dados do perfil.",
        type: "error",
      });
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleSavePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordMessage({ text: "", type: "" });

    if (!user) {
      setPasswordMessage({
        text: "Usuário não autenticado.",
        type: "error",
      });
      return;
    }

    if (!oldPassword) {
      setPasswordMessage({
        text: "Informe sua senha atual.",
        type: "error",
      });
      return;
    }

    if (newPassword.length < 4 || newPassword.length > 8) {
      setPasswordMessage({
        text: "A nova senha deve ter entre 4 e 8 caracteres.",
        type: "error",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        text: "As senhas não são iguais.",
        type: "error",
      });
      return;
    }

    setIsSavingPassword(true);

    try {
      await changePassword({
        oldPassword,
        newPassword,
      });

      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordForm(false);

      setPasswordMessage({
        text: "Senha alterada com sucesso!",
        type: "success",
      });
    } catch (err) {
      setPasswordMessage({
        text: err instanceof Error
          ? err.message
          : "Erro ao atualizar senha.",
        type: "error",
      });
    } finally {
      setIsSavingPassword(false);
    }
  }

  return (
    <div className="profile-page">
      <div className="profile-window">
        <header className="profile-header">
          <div className="profile-header-icon">
            <ProfileHeaderIcon size={64} />
          </div>
          <div>
            <h1>Perfil do Usuário</h1>
            <p>Veja e edite seus dados de acesso.</p>
          </div>

          <button
            className="help-button"
            type="button"
            onClick={() => setShowHelp((prev) => !prev)}
          >
            <InfoCircleIcon size={18} />
            Ajuda
          </button>
        </header>

        {showHelp && (
          <div className="profile-help">
            <strong>Ajuda do Perfil:</strong> Clique em <em>Editar Perfil</em> para
            alterar seu nome de usuário (3 a 10 caracteres) ou e-mail. Use{' '}
            <em>Alterar Senha</em> para definir uma nova senha de 4 a 8 caracteres.
          </div>
        )}

        <div className="profile-content">
          <div className="profile-tabs">
            <button
              type="button"
              className={activeTab === "personal" ? "active" : ""}
              onClick={() => setActiveTab("personal")}
            >
              Dados Pessoais
            </button>

            <button
              type="button"

              className={activeTab === "settings" ? "active" : ""}
              onClick={() => setActiveTab("settings")}
            >
              Configurações
            </button>
          </div>

          {activeTab === "personal" ? (
            <>
              <div className="profile-columns">
                <section className="profile-panel">
                  <div className="panel-title">
                    <SmallUserIcon size={22} />
                    Informações do Usuário
                  </div>

                  <div className="user-information">
                    <div className="avatar-section">
                      <div className="profile-avatar">
                        {avatarUrl ? (
                          <img src={avatarUrl} alt="Foto do usuário" />
                        ) : (
                          <DefaultAvatarSvg />
                        )}
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={handlePhotoChange}
                      />

                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Alterar Foto...
                      </button>
                    </div>

                    <div className="user-details">
                      <form onSubmit={handleSaveProfile}>
                        <label htmlFor="profile-username">Nome de Usuário:</label>
                        <input
                          id="profile-username"
                          type="text"
                          value={username}
                          disabled={!editing || isSavingProfile}
                          onChange={(e) => setUsername(e.target.value)}
                          maxLength={10}
                        />

                        <label htmlFor="profile-email">E-mail:</label>
                        <input
                          id="profile-email"
                          type="email"
                          value={email}
                          disabled={!editing || isSavingProfile}
                          onChange={(e) => setEmail(e.target.value)}
                        />

                        <label><strong>Tipo de Conta:</strong></label>
                        <span className="account-type">
                          <SmallUserIcon size={16} /> Usuário
                        </span>

                        <strong>Membro desde:</strong>
                        <span className="member-date">
                          <CalendarIcon size={16} /> 01/01/2024
                        </span>

                        {editing && (
                          <button
                            className="primary-button"
                            type="submit"
                            disabled={isSavingProfile}
                          >
                            {isSavingProfile
                              ? "Salvando..."
                              : "Salvar Alterações"}
                          </button>
                        )}
                      </form>

                      {profileMessage.text && (
                        <div className={`profile-message ${profileMessage.type}`}>
                          {profileMessage.text}
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                <section className="profile-panel">
                  <div className="panel-title">
                    <StarIcon size={22} />
                    Ações
                  </div>

                  <div className="action-list">
                    <div className="action-item">
                      <button
                        type="button"
                        className="action-button"
                        onClick={() => {
                          setEditing((prev) => !prev);
                          setProfileMessage({ text: "", type: "" });
                        }}
                      >
                        <PencilIcon size={18} /> {editing ? "Cancelar edição" : "Editar Perfil"}
                      </button>
                      <p>Atualize suas informações pessoais.</p>
                    </div>

                    <div className="action-item">
                      <button
                        type="button"
                        className="action-button"
                        onClick={() => {
                          setShowPasswordForm((prev) => !prev);
                          setPasswordMessage({ text: "", type: "" });
                        }}
                      >
                        <KeyIcon size={18} /> Alterar Senha
                      </button>
                      <p>Defina uma nova senha para sua conta.</p>
                    </div>

                    <div className="action-item">
                      <button
                        type="button"
                        className="action-button"
                        onClick={() => setActiveTab("settings")}
                      >
                        <GearIcon size={18} /> Configurações
                      </button>
                      <p>Personalize suas preferências.</p>
                    </div>

                    {passwordMessage.text && (
                      <div className={`profile-message ${passwordMessage.type}`}>
                        {passwordMessage.text}
                      </div>
                    )}
                  </div>
                </section>
              </div>

              {showPasswordForm && (
                <section className="profile-panel password-panel">
                  <div className="panel-title">
                    <KeyIcon size={20} />
                    Alterar Senha
                  </div>

                  <form className="password-form" onSubmit={handleSavePassword}>
                    <label htmlFor="old-password">Senha Atual:</label>
                    <input
                      id="old-password"
                      type="password"
                      value={oldPassword}
                      disabled={isSavingPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                    />

                    <label htmlFor="new-password">Nova Senha:</label>
                    <input
                      id="new-password"
                      type="password"
                      value={newPassword}
                      disabled={isSavingPassword}
                      maxLength={8}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />

                    <label htmlFor="confirm-password">Confirmar Nova Senha:</label>
                    <input
                      id="confirm-password"
                      type="password"
                      value={confirmPassword}
                      disabled={isSavingPassword}
                      maxLength={8}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />

                    {passwordMessage.text && (
                      <p className={`profile-message ${passwordMessage.type}`}>
                        {passwordMessage.text}
                      </p>
                    )}

                    <button
                      className="primary-button"
                      type="submit"
                      disabled={isSavingPassword}
                    >
                      {isSavingPassword ? "Atualizando..." : "Atualizar Senha"}
                    </button>
                  </form>
                </section>
              )}

              <section className="profile-panel account-panel">
                <div className="panel-title">
                  <InfoCircleIcon size={25} />
                  Sobre sua conta
                </div>

                <div className="account-description">
                  <InfoCircleIcon size={40} />
                  <p>
                    Sua conta possui acesso ao Kanban Desk com permissões de
                    usuário padrão.
                    <br />
                    Você pode criar, editar e gerenciar seus projetos e tarefas.
                  </p>
                </div>
              </section>

              <section className="profile-panel statistics-panel">
                <div className="panel-title">
                  <StatsBarIcon size={20} />
                  Estatísticas
                </div>

                <div className="statistics-grid">
                  <div className="statistic">
                    <FolderStatIcon size={44} />
                    <div>
                      <p>Projetos</p>
                    </div>
                  </div>

                  <div className="statistic">
                    <ClipboardStatIcon size={38} />
                    <div>
                      <p>Tarefas</p>
                    </div>
                  </div>

                  <div className="statistic">
                    <CheckStatIcon size={40} />
                    <div>
                      <p>Concluídas</p>
                    </div>
                  </div>
                </div>
              </section>
            </>
          ) : (
            <section className="profile-panel settings-panel">
              <div className="panel-title">
                <GearIcon size={20} />
                Configurações da Conta
              </div>

              <div className="setting-option">
                <div>
                  <strong>Cartões compactos</strong>
                  <p>Utilizar cartões menores na visualização dos projetos.</p>
                </div>

                <input
                  type="checkbox"
                  checked={compactCards}
                  onChange={(e) => {
                    setCompactCards(e.target.checked);
                    setSettingsSaved(false);
                  }}
                />
              </div>

              <div className="setting-option">
                <div>
                  <strong>Confirmar antes de ações</strong>
                  <p>
                    Solicita confirmação antes de arquivar ou remover itens.
                  </p>
                </div>

                <input
                  type="checkbox"
                  checked={confirmBeforeAction}

                  onChange={(e) => {
                    setConfirmBeforeAction(e.target.checked);
                    setSettingsSaved(false);
                  }}
                />
              </div>

              <button
                type="button"
                className="primary-button"
                onClick={() => setSettingsSaved(true)}
              >
                Salvar Configurações
              </button>

              {settingsSaved && (
                <div className="profile-message success">
                  Preferências salvas com sucesso!
                </div>
              )}

            </section>
          )}
        </div>
      </div>
    </div>
  );
}
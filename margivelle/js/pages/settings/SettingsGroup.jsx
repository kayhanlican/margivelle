// A titled group inside a settings section.
export default function SettingsGroup({ title, description, children }) {
  return (
    <div className="settings-group">
      <div className="settings-group-text">
        <h3 className="settings-group-title">{title}</h3>
        {description && (
          <p className="settings-group-description">{description}</p>
        )}
      </div>
      <div className="settings-group-body">{children}</div>
    </div>
  );
}

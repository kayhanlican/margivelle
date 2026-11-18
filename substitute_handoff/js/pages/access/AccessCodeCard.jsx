import { Mail, XCircle } from "lucide-react";

import { sharedLabels } from "../../categories.js";
import CopyButton from "../../components/CopyButton.jsx";
import { formatDateTime } from "../../dates.js";
import { STATUS_LABELS, isCurrent } from "./accessCodes.js";

// Who has (or will get) the code.
function recipientText(code) {
  if (code.substitute_name) return `Used by ${code.substitute_name}`;
  if (code.recipient_email) return `Emailed to ${code.recipient_email}`;
  return "Not shared yet";
}

// One access code.  The page owns the share and revoke dialogs.
export default function AccessCodeCard({ code, onShare, onRevoke }) {
  return (
    <article className="access-card" data-cy="code-row" data-code={code.code}>
      <div className="access-card-header">
        <div className="access-card-title">
          <span className="access-card-code">{code.code}</span>
          <span className={`access-status access-status-${code.status}`}>
            {STATUS_LABELS[code.status]}
          </span>
        </div>
        <div className="access-card-actions">
          <CopyButton text={code.code} />
          {code.status === "unused" && (
            <button
              type="button"
              className="dashboard-small-button"
              onClick={() => onShare(code)}
              data-cy="share-code"
            >
              <Mail size={15} /> Share by Email
            </button>
          )}
          {isCurrent(code) && (
            <button
              type="button"
              className="dashboard-small-button dashboard-danger-button"
              onClick={() => onRevoke(code)}
              data-cy="revoke-code"
            >
              <XCircle size={15} /> Revoke
            </button>
          )}
        </div>
      </div>

      <dl className="access-card-details">
        <div>
          <dt>Classes</dt>
          <dd>
            {code.classes.map((classroom) => classroom.name).join(", ") ||
              "No classes (deleted)"}
          </dd>
        </div>
        <div>
          <dt>Shares</dt>
          <dd>{sharedLabels(code.shared)}</dd>
        </div>
        <div>
          <dt>Access window</dt>
          <dd>
            {formatDateTime(code.starts_at)}
            <br />
            to {formatDateTime(code.ends_at)}
          </dd>
        </div>
        <div>
          <dt>Substitute</dt>
          <dd>
            {recipientText(code)}
            {code.revoked_at && (
              <>
                <br />
                Revoked {formatDateTime(code.revoked_at)}
              </>
            )}
          </dd>
        </div>
      </dl>
    </article>
  );
}

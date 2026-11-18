import { Mail, XCircle } from "lucide-react";

import { SHARE_CATEGORIES } from "../../categories.js";
import Avatar from "../../components/Avatar.jsx";
import CopyButton from "../../components/CopyButton.jsx";
import { formatDateTime, formatWindow } from "../../dates.js";
import { Status, classNames, isCurrent } from "./accessCodes.js";

// Who has (or will get) the code.
function recipient(code) {
  if (code.substitute_name) return `Used by ${code.substitute_name}`;
  if (code.recipient_email) return `Emailed to ${code.recipient_email}`;
  return "Not shared yet";
}

// One access code as a ledger row.  The page owns the share/revoke dialogs.
export default function AccessCodeRow({ code, onShare, onRevoke }) {
  return (
    <li className="code-row" data-cy="code-row" data-code={code.code}>
      <div className="code-row-id">
        <span className="code code-row-code">{code.code}</span>
        <Status status={code.status} />
      </div>
      <div className="code-row-what">
        <span className="code-row-classes">{classNames(code)}</span>
        <span className="tag-list">
          {SHARE_CATEGORIES.filter(({ key }) => code.shared[key]).map(
            ({ key, label }) => (
              <span className="tag" key={key}>
                {label}
              </span>
            ),
          )}
        </span>
      </div>
      <div className="code-row-when">
        <span>{formatWindow(code.starts_at, code.ends_at)}</span>
        <span className="muted code-row-recipient">
          {code.substitute_name && (
            <Avatar
              fullname={code.substitute_name}
              url={code.substitute_avatar_url}
              size="xs"
            />
          )}
          {recipient(code)}
          {code.revoked_at && ` · Revoked ${formatDateTime(code.revoked_at)}`}
        </span>
      </div>
      <div className="code-row-actions">
        <CopyButton text={code.code} />
        {code.status === "unused" && (
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => onShare(code)}
            data-cy="share-code"
          >
            <Mail size={14} /> Email
          </button>
        )}
        {isCurrent(code) && (
          <button
            type="button"
            className="btn btn--danger-quiet btn--sm"
            onClick={() => onRevoke(code)}
            data-cy="revoke-code"
          >
            <XCircle size={14} /> Revoke
          </button>
        )}
      </div>
    </li>
  );
}

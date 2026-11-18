import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

// Title block at the top of a page.  back: {to, label} shows a breadcrumb.
export default function PageHeader({
  eyebrow,
  title,
  description,
  meta,
  actions,
  back,
}) {
  return (
    <>
      {back && (
        <Link className="breadcrumb" to={back.to}>
          <ArrowLeft size={15} /> {back.label}
        </Link>
      )}
      <header className="page-header">
        <div className="page-header-text">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1 className="page-title" data-cy="page-title">
            {title}
          </h1>
          {description && <p className="page-description">{description}</p>}
          {meta && <div className="page-meta">{meta}</div>}
        </div>
        {actions && <div className="button-row">{actions}</div>}
      </header>
    </>
  );
}

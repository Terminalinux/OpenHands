import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FileArchive, FolderCheck } from "#/components/brand/icons";
import { ProductionSnapshot } from "#/api/production/production.types";
import { useStudioCopy } from "../studio/copy";
import type { useProjectImport } from "#/hooks/mutation/use-production-command";

export function ProjectArchive({
  chosen,
  snapshot,
  upload,
  disabled,
  errorMessage,
}: {
  chosen?: File;
  snapshot: ProductionSnapshot;
  upload: ReturnType<typeof useProjectImport>;
  disabled: boolean;
  errorMessage: (error: unknown) => string;
}) {
  const c = useStudioCopy();
  const { t } = useTranslation();
  const chooser = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);
  const { project } = snapshot.record;
  const limit = snapshot.import_limit_mb;
  if (project)
    return (
      <div className="oh-line oh-archive" role="status">
        <FolderCheck className="oh-accent" size={20} />
        <div className="oh-grow">
          <strong>{project.folder}</strong>
          <div className="oh-muted">
            {t("PRODUCTION$IMPORTED", {
              files: project.files,
              skipped: project.excluded,
            })}
          </div>
          <details className="oh-muted">
            <summary>{t("PRODUCTION$CHECKSUM")}</summary>
            <code>{project.sha256}</code>
          </details>
        </div>
      </div>
    );
  if (!limit) return null;
  const select = (file?: File) => {
    if (!file || disabled) return;
    upload.reset();
    const reject =
      !file.size ||
      file.size > limit * 1024 * 1024 ||
      !file.name.toLowerCase().endsWith(".zip");
    setInvalid(reject);
    if (!reject) upload.mutate(file);
  };
  return (
    <div className="oh-archive">
      {chosen && (
        <div className="oh-stack oh-chosen">
          <strong>
            {c.fileChosen} · {chosen.name}
          </strong>
          <small>{c.filePrivacy}</small>
          <button
            className="oh-btn oh-primary"
            type="button"
            disabled={disabled}
            onClick={() => select(chosen)}
          >
            <FileArchive size={16} />
            {c.confirmImport}
          </button>
        </div>
      )}
      <div className="oh-line oh-wrap">
        <input
          hidden
          type="file"
          ref={chooser}
          accept=".zip,application/zip"
          aria-label={t("PRODUCTION$PROJECT_ZIP")}
          disabled={disabled}
          onChange={(event) => {
            select(event.currentTarget.files?.[0]);
            if (chooser.current) chooser.current.value = "";
          }}
        />
        <button
          type="button"
          className="oh-btn"
          disabled={disabled}
          onClick={() => chooser.current?.click()}
        >
          <FileArchive size={16} />
          {t("PRODUCTION$PROJECT_ZIP")}
        </button>
        <small className="oh-grow oh-muted">
          {t("PRODUCTION$ZIP_HELP", { limit })}
        </small>
      </div>
      {upload.isPending && (
        <div role="status">
          <small>
            {t("PRODUCTION$UPLOADING")} · {upload.progress}%
          </small>
          <progress
            aria-label={t("PRODUCTION$UPLOADING")}
            value={upload.progress}
            max={100}
          />
        </div>
      )}
      {(invalid || upload.error) && (
        <div className="oh-error" role="alert">
          {invalid
            ? t("PRODUCTION$ZIP_SIZE", { limit })
            : errorMessage(upload.error)}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import {
  FileArchive,
  FileCode2,
  FileUp,
  FolderOpen,
  Search,
  Workflow,
  X,
} from "#/components/brand/icons";
import type { LocalProject } from "./archive";
import { formatSize } from "./workspace";
import { useStudioCopy } from "./copy";

interface ProjectProps {
  project: LocalProject | null;
  loading: boolean;
  load: (file: File) => void;
  clear: () => void;
  start: () => void;
}
export function ProjectView({
  project,
  loading,
  load,
  clear,
  start,
}: ProjectProps) {
  const c = useStudioCopy();
  const picker = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState("");
  const [show, setShow] = useState(100);
  const [selection, setSelection] = useState("");
  const [content, setContent] = useState("");
  const [hover, setHover] = useState(false);
  const selected = project?.entries.find((f) => f.filename === selection);
  const files =
    project?.entries.filter((f) =>
      f.filename.toLowerCase().includes(filter.toLowerCase()),
    ) || [];
  useEffect(() => {
    if (!selected) return undefined;
    const abort = new AbortController();
    setContent(c.loadingFile);
    import("./archive")
      .then((m) => m.readSource(selected, abort.signal))
      .then((source) => {
        if (!abort.signal.aborted) setContent(source);
      })
      .catch(() => {
        if (!abort.signal.aborted) setContent(c.readFailed);
      });
    return () => abort.abort();
  }, [selected, c]);
  return (
    <section className="st-project">
      <input
        type="file"
        hidden
        ref={picker}
        aria-label={c.zip}
        accept=".zip,application/zip"
        disabled={loading}
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          if (f) load(f);
          if (picker.current) picker.current.value = "";
        }}
      />
      {!project && (
        <div
          className="st-drop"
          data-hover={hover}
          onDragOver={(e) => {
            e.preventDefault();
            setHover(true);
          }}
          onDragLeave={() => setHover(false)}
          onDrop={(e) => {
            e.preventDefault();
            setHover(false);
            const f = e.dataTransfer.files[0];
            if (f && !loading) load(f);
          }}
        >
          <span className="st-tile" data-color="cyan">
            <FileArchive />
          </span>
          <button
            type="button"
            className="st-button primary"
            disabled={loading}
            onClick={() => picker.current?.click()}
          >
            <FileUp />
            {loading ? c.reading : c.choose}
          </button>
          <p>{c.drag}</p>
          <small>{c.fileNote}</small>
        </div>
      )}
      {project && (
        <>
          <div className="st-project-line">
            <span className="st-tile" data-color="cyan">
              <FolderOpen />
            </span>
            <div className="st-grow">
              <strong>{project.file.name}</strong>
              <small>
                {formatSize(project.file.size)} · {c.accepted}{" "}
                {project.entries.length} · {c.skipped} {project.excluded}
              </small>
            </div>
            <button
              type="button"
              className="st-icon"
              onClick={() => picker.current?.click()}
              title={c.changeFile}
              aria-label={c.changeFile}
              disabled={loading}
            >
              <FileUp />
            </button>
            <button
              type="button"
              className="st-icon"
              onClick={clear}
              title={c.detach}
              aria-label={c.detach}
            >
              <X />
            </button>
            <button
              type="button"
              disabled={loading}
              className="st-button primary"
              onClick={start}
            >
              <Workflow />
              {c.useArchive}
            </button>
          </div>
          <div className="st-reader">
            <div className="st-index">
              <label className="st-filter">
                <Search />
                <input
                  type="search"
                  placeholder={c.filter}
                  aria-label={c.filter}
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setShow(100);
                  }}
                />
              </label>
              <div>
                {files.slice(0, show).map((f) => (
                  <button
                    type="button"
                    key={f.filename}
                    aria-pressed={selection === f.filename}
                    title={f.filename}
                    onClick={() => setSelection(f.filename)}
                  >
                    <FileCode2 />
                    {f.filename}
                  </button>
                ))}
                {!files.length && <p>{c.noResults}</p>}
                {files.length > show && (
                  <button type="button" onClick={() => setShow(show + 100)}>
                    {c.more}
                  </button>
                )}
              </div>
            </div>
            <div className="st-source">
              {selected ? (
                <>
                  <div>
                    {selected.filename} ·{" "}
                    {formatSize(selected.uncompressedSize)}
                  </div>
                  <pre>{content}</pre>
                </>
              ) : (
                <p>{c.selectFile}</p>
              )}
            </div>
          </div>
          <p className="st-hint">{c.filePrivacy}</p>
        </>
      )}
    </section>
  );
}

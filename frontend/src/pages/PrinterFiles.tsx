import { useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  Folder,
  File as FileIcon,
  Printer,
  Trash2,
  Upload,
  Search,
} from "lucide-react";
import {
  useFileDelete,
  useFilePrint,
  useFiles,
} from "../api/hooks";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ErrorState } from "../components/ErrorState";
import { ProgressBar } from "../components/ProgressBar";
import { api, LocalApiError } from "../api/client";
import { formatBytes, formatDate } from "../lib/format";
import { useQueryClient } from "@tanstack/react-query";

const ROOT = "/usb/";

function joinPath(base: string, name: string): string {
  return base.endsWith("/") ? base + name : base + "/" + name;
}

export function PrinterFiles() {
  const [path, setPath] = useState(ROOT);
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();

  const { data, isLoading, error } = useFiles(path);
  const del = useFileDelete();
  const print = useFilePrint();

  const children = (data?.children ?? []) as Array<typeof data extends infer T ? T : never> & any[];

  const filtered = useMemo(() => {
    if (!search.trim()) return children;
    const q = search.toLowerCase();
    return children.filter(
      (c: any) =>
        (c.display_name ?? c.name).toLowerCase().includes(q),
    );
  }, [children, search]);

  const folders = filtered.filter(
    (c: any) => c.type === "FOLDER",
  );
  const files = filtered.filter((c: any) => c.type !== "FOLDER");

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadPct(0);
    const target = joinPath(path, file.name);
    try {
      await api.uploadFile(target, file, {
        onProgress: setUploadPct,
        overwrite: true,
      });
      qc.invalidateQueries({ queryKey: ["printer", "files"] });
    } catch (e) {
      const err = e as LocalApiError;
      setUploadError(err.detail?.error ?? err.message);
    } finally {
      setUploadPct(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const crumbs = path.replace(/\/$/, "").split("/").filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1 text-sm">
          <button
            onClick={() => setPath(ROOT)}
            className="text-accent hover:underline"
          >
            /usb
          </button>
          {crumbs.slice(1).map((c, i) => {
            const sub = "/" + crumbs.slice(0, i + 2).join("/") + "/";
            return (
              <span key={sub} className="flex items-center gap-1">
                <ChevronRight size={14} className="text-text-muted" />
                <button
                  onClick={() => setPath(sub)}
                  className="text-accent hover:underline"
                >
                  {c}
                </button>
              </span>
            );
          })}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <input
              className="input pl-8 w-56"
              placeholder="Search…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".gcode,.bgcode,.gco"
            className="hidden"
            onChange={onUpload}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-primary"
          >
            <Upload size={14} />
            Upload
          </button>
        </div>
      </div>

      {uploadPct != null && (
        <div className="card p-3">
          <div className="text-sm mb-1">Uploading… {uploadPct.toFixed(0)}%</div>
          <ProgressBar value={uploadPct} />
        </div>
      )}
      {uploadError && (
        <div className="card p-3 text-sm text-state-err">
          Upload failed: {uploadError}
        </div>
      )}

      {error ? (
        <ErrorState
          title="Cannot list files"
          message={(error as LocalApiError).message}
          kind={(error as LocalApiError).detail?.kind}
        />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-bg-panel text-text-secondary">
              <tr className="text-left">
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium hidden md:table-cell">Size</th>
                <th className="px-4 py-2 font-medium hidden md:table-cell">Modified</th>
                <th className="px-4 py-2 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bg-border">
              {isLoading && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-text-muted">
                    Loading…
                  </td>
                </tr>
              )}
              {folders.map((c: any) => {
                const sub = joinPath(path, c.name);
                return (
                  <tr key={sub} className="hover:bg-bg-hover">
                    <td className="px-4 py-2">
                      <button
                        onClick={() => setPath(sub.endsWith("/") ? sub : sub + "/")}
                        className="flex items-center gap-2 text-text-primary hover:text-accent"
                      >
                        <Folder size={16} className="text-accent" />
                        {c.display_name || c.name}
                      </button>
                    </td>
                    <td className="px-4 py-2 hidden md:table-cell text-text-muted">—</td>
                    <td className="px-4 py-2 hidden md:table-cell text-text-muted">
                      {formatDate(c.m_timestamp)}
                    </td>
                    <td />
                  </tr>
                );
              })}
              {files.map((c: any) => {
                const fpath = joinPath(path, c.name);
                return (
                  <tr key={fpath} className="hover:bg-bg-hover">
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <Thumbnail path={fpath} />
                        <span>{c.display_name || c.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2 hidden md:table-cell text-text-muted">
                      {formatBytes(c.size)}
                    </td>
                    <td className="px-4 py-2 hidden md:table-cell text-text-muted">
                      {formatDate(c.m_timestamp)}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-2">
                        <button
                          className="btn-primary"
                          onClick={() => print.mutate(fpath)}
                        >
                          <Printer size={14} />
                          Print
                        </button>
                        <button
                          className="btn-danger"
                          onClick={() => setDeleting(fpath)}
                          disabled={c.ro}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!isLoading && filtered.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-text-muted">
                    {search ? "No files match this search." : "This folder is empty."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={deleting != null}
        title="Delete this file?"
        description={deleting ? `${deleting}\n\nThis cannot be undone.` : ""}
        destructive
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) del.mutate(deleting);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function Thumbnail({ path }: { path: string }) {
  const url = `/api/local/printer/thumbnail?path=${encodeURIComponent(path)}&large=false`;
  return (
    <span className="inline-flex w-8 h-8 rounded bg-bg-hover items-center justify-center overflow-hidden">
      <img
        src={url}
        alt=""
        loading="lazy"
        className="w-8 h-8 object-cover"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none";
          (e.target as HTMLImageElement).parentElement?.appendChild(
            (() => {
              const i = document.createElement("span");
              i.innerHTML =
                '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/></svg>';
              i.className = "text-text-muted";
              return i;
            })(),
          );
        }}
      />
    </span>
  );
}

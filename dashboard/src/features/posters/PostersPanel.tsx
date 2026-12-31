import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, CirclePlus, Eye, EyeOff, LoaderCircle, Search, Trash2 } from "lucide-react";
import { api } from "../../shared/api/client";
import type { Poster, PosterInput } from "../../shared/types";
import PosterEditor from "./PosterEditor";

interface Props {
  notify: (message: string, kind?: "success" | "error") => void;
}

function posterDetailSummary(poster: Poster): string {
  if (Array.isArray(poster.details)) return poster.details.join(" · ");
  return [poster.details.role, poster.details.salary].filter(Boolean).join(" · ");
}

export default function PostersPanel({ notify }: Props) {
  const [items, setItems] = useState<Poster[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [visibility, setVisibility] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Poster | "new" | null>(null);
  const [workingId, setWorkingId] = useState("");
  const pageSize = 20;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.posters({
        page,
        limit: pageSize,
        search: search || undefined,
        is_visible: visibility === "" ? undefined : visibility === "visible",
      });
      setItems(response.items);
      setTotal(response.total);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load posters");
    } finally {
      setLoading(false);
    }
  }, [page, search, visibility]);

  useEffect(() => { void load(); }, [load]);

  async function save(data: PosterInput, file: File | null) {
    if (editor === "new") {
      if (!file) throw new Error("Choose an image for this poster.");
      await api.createPoster(data, file);
      notify("Poster created and saved as hidden");
    } else if (editor) {
      await api.updatePoster(editor.id, data);
      if (file) {
        try {
          await api.replacePosterImage(editor.id, file);
        } catch (cause) {
          await load();
          const reason = cause instanceof Error ? cause.message : "Unknown upload error";
          throw new Error(`Poster details were saved, but the image could not be replaced: ${reason}`);
        }
      }
      notify(file ? "Poster details and image updated" : "Poster details updated");
    }
    await load();
  }

  async function toggleVisibility(poster: Poster) {
    setWorkingId(poster.id);
    try {
      await api.setPosterVisibility(poster.id, !poster.is_visible);
      notify(poster.is_visible ? "Poster hidden" : "Poster made public");
      await load();
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not update poster visibility", "error");
    } finally {
      setWorkingId("");
    }
  }

  async function remove(poster: Poster) {
    if (!window.confirm(`Delete "${poster.title}"? This also removes its uploaded image.`)) return;
    setWorkingId(poster.id);
    try {
      await api.deletePoster(poster.id);
      notify("Poster deleted");
      if (items.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not delete poster", "error");
    } finally {
      setWorkingId("");
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const filtersActive = !!(search || visibility);

  return (
    <section className="recruitment-panel w-full">
      <div className="flex flex-col justify-between gap-3 px-1 py-2 sm:flex-row sm:items-start sm:py-3">
        <div>
          <p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">POSTER LIBRARY</p>
          <h2 className="font-serif text-2xl text-slate-900">Posters</h2>
          <p className="mt-1 text-xs text-slate-500">{total.toLocaleString()} posters · manage uploaded images and visibility</p>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 self-start rounded-lg bg-purple-700 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-purple-800"
          onClick={() => setEditor("new")}
        >
          <CirclePlus size={16} />Add a poster
        </button>
      </div>

      <div className="flex flex-nowrap items-center gap-2 border-y border-slate-100 bg-white px-2 py-2">
        <label className="flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-400 focus-within:border-purple-400">
          <Search size={15} />
          <input
            aria-label="Search posters"
            className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
            placeholder="Search title, country, or category…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </label>
        <select
          className="h-9 shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400"
          aria-label="Filter posters by visibility"
          value={visibility}
          onChange={(event) => { setVisibility(event.target.value); setPage(1); }}
        >
          <option value="">All visibility</option>
          <option value="visible">Public</option>
          <option value="hidden">Hidden</option>
        </select>
      </div>

      {error && (
        <div role="alert" className="my-3 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
          {error}
          <button type="button" className="font-semibold underline" onClick={() => void load()}>Try again</button>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 text-xs text-slate-500">
          <LoaderCircle className="animate-spin text-purple-700" size={18} />Loading posters…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-14 text-center">
          <p className="text-sm font-semibold text-slate-700">{filtersActive ? "No posters match these filters." : "No posters yet."}</p>
          {!filtersActive && <button type="button" className="mt-2 text-xs font-semibold text-purple-700 hover:underline" onClick={() => setEditor("new")}>Create the first poster</button>}
        </div>
      ) : (
        <div className="grid gap-4 py-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((poster) => (
            <article key={poster.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="relative aspect-[16/9] bg-slate-100">
                <img src={poster.image} alt={poster.title} className="h-full w-full object-cover" loading="lazy" />
                <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-semibold ${poster.is_visible ? "bg-emerald-50 text-emerald-800" : "bg-slate-900/80 text-white"}`}>
                  {poster.is_visible ? "Public" : "Hidden"}
                </span>
              </div>
              <div className="p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-purple-700">{poster.country} · {poster.category}</p>
                <h3 className="mt-1 truncate text-sm font-semibold text-slate-900" title={poster.title}>{poster.title}</h3>
                <p className="mt-2 line-clamp-2 min-h-9 text-xs leading-4 text-slate-500">{poster.description}</p>
                {posterDetailSummary(poster) && <p className="mt-2 truncate text-[10px] text-slate-600" title={posterDetailSummary(poster)}>{posterDetailSummary(poster)}</p>}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-[10px] text-slate-500">Order {poster.sort_order}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-semibold text-slate-700 hover:border-purple-200 hover:text-purple-700 disabled:opacity-50"
                      disabled={workingId === poster.id}
                      onClick={() => void toggleVisibility(poster)}
                    >
                      {poster.is_visible ? <EyeOff size={14} /> : <Eye size={14} />}
                      {poster.is_visible ? "Hide" : "Publish"}
                    </button>
                    <button
                      type="button"
                      className="rounded-lg px-2.5 py-2 text-[10px] font-semibold text-purple-700 hover:bg-purple-50"
                      onClick={() => setEditor(poster)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      aria-label={`Delete ${poster.title}`}
                      title="Delete poster"
                      disabled={workingId === poster.id}
                      onClick={() => void remove(poster)}
                    >
                      {workingId === poster.id ? <LoaderCircle size={15} className="animate-spin" /> : <Trash2 size={15} />}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="flex min-h-11 items-center justify-between border-t border-slate-100 px-2 text-[10px] text-slate-500">
        <span>{total === 0 ? "No results" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} posters`}</span>
        <div className="flex items-center gap-2">
          <button type="button" className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /></button>
          <span>{page} / {totalPages}</span>
          <button type="button" className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}><ChevronRight size={15} /></button>
        </div>
      </div>

      {editor && (
        <PosterEditor
          poster={editor === "new" ? undefined : editor}
          onClose={() => setEditor(null)}
          onSave={save}
        />
      )}
    </section>
  );
}

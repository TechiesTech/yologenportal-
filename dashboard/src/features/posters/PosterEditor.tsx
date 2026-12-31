import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import type { Poster, PosterDetails, PosterInput, PosterTheme } from "../../shared/types";

const inputClass = "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-100";
const maxImageBytes = 5 * 1024 * 1024;
const defaultTheme: PosterTheme = {
  primary: "#1F4E99",
  background: "#F2F5FB",
  text: "#0B1B36",
};

function emptyPosterDetails(): PosterDetails {
  return {
    role: "",
    age_limit: "",
    salary: "",
    accommodation_food: "Provided",
    duty: "",
    processing_time: "",
  };
}

interface Props {
  poster?: Poster;
  onClose: () => void;
  onSave: (data: PosterInput, file: File | null) => Promise<void>;
}

export default function PosterEditor({ poster, onClose, onSave }: Props) {
  const [country, setCountry] = useState(poster?.country ?? "");
  const [category, setCategory] = useState(poster?.category ?? "");
  const [title, setTitle] = useState(poster?.title ?? "");
  const [description, setDescription] = useState(poster?.description ?? "");
  const [details, setDetails] = useState<PosterDetails>(() => {
    if (poster && !Array.isArray(poster.details)) return poster.details;
    return emptyPosterDetails();
  });
  const [sortOrder, setSortOrder] = useState(String(poster?.sort_order ?? 0));
  const [themeEnabled, setThemeEnabled] = useState(poster?.theme_source === "manual");
  const [theme, setTheme] = useState<PosterTheme>(poster?.theme ?? defaultTheme);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, saving]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function chooseFile(selected?: File) {
    if (!selected) return;
    setImageError("");
    if (selected.size > maxImageBytes) {
      setFile(null);
      setImageError("Choose an image no larger than 5 MB.");
      return;
    }
    setFile(selected);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const requiredTextFields = [
      ["Country", country, 2],
      ["Category", category, 2],
      ["Title", title, 2],
      ["Description", description, 10],
      ["Role", details.role, 2],
      ["Age limit", details.age_limit, 2],
      ["Salary", details.salary, 2],
      ["Duty", details.duty, 2],
      ["Processing time", details.processing_time, 2],
    ] as const;
    const invalidFields = requiredTextFields
      .filter(([, value, minimum]) => value.trim().length < minimum)
      .map(([label, , minimum]) => `${label} (at least ${minimum} characters)`);
    if (invalidFields.length) {
      setError(`Update these fields: ${invalidFields.join(", ")}.`);
      return;
    }
    if (!poster && !file) {
      setError("Choose a poster image to upload.");
      return;
    }
    setSaving(true);
    const payload: PosterInput = {
      country: country.trim(),
      category: category.trim(),
      title: title.trim(),
      description: description.trim(),
      details: {
        ...details,
        role: details.role.trim(),
        age_limit: details.age_limit.trim(),
        salary: details.salary.trim(),
        duty: details.duty.trim(),
        processing_time: details.processing_time.trim(),
      },
      theme: themeEnabled ? theme : null,
      sort_order: Number(sortOrder),
    };
    try {
      await onSave(payload, file);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this poster");
    } finally {
      setSaving(false);
    }
  }

  function updateTheme(key: keyof PosterTheme, value: string) {
    setTheme((current) => ({ ...current, [key]: value }));
  }

  const displayedImage = previewUrl ?? poster?.image;
  const legacyDetails = poster && Array.isArray(poster.details) ? poster.details : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="poster-editor-title"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">
              {poster ? "POSTER DETAILS" : "NEW POSTER"}
            </p>
            <h2 id="poster-editor-title" className="font-serif text-2xl text-slate-900">
              {poster ? "Edit poster" : "Create a poster"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {poster ? "Update the poster details or replace its image." : "Upload a JPG, PNG, or WEBP image (up to 5 MB)."}
            </p>
          </div>
          <button
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            chooseFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        <div className="mb-5 grid gap-4 sm:grid-cols-[180px_1fr]">
          <button
            type="button"
            className="group relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-xl border border-dashed border-purple-200 bg-purple-50/50 text-purple-700 hover:bg-purple-50"
            onClick={() => fileRef.current?.click()}
            aria-label={poster ? "Choose a replacement poster image" : "Choose a poster image"}
          >
            {displayedImage ? (
              <img src={displayedImage} alt="Poster preview" className="h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 text-xs font-semibold">
                <ImagePlus size={25} />Choose image
              </span>
            )}
            {displayedImage && (
              <span className="absolute inset-0 grid place-items-center bg-slate-950/40 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">
                Choose image
              </span>
            )}
          </button>
          <div className="flex flex-col justify-center">
            <p className="text-xs font-semibold text-slate-800">
              {file?.name ?? (poster ? "Current poster image" : "No image selected")}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">
              {file ? `${(file.size / 1024).toFixed(0)} KB` : "JPG, PNG, or WEBP · maximum 5 MB"}
            </p>
            <button
              type="button"
              className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-purple-200 hover:text-purple-700"
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={14} />{file ? "Choose another" : poster ? "Replace image" : "Browse images"}
            </button>
            {poster && file && <p className="mt-2 text-[10px] text-purple-700">This image will upload when you save changes.</p>}
            {imageError && <p role="alert" className="mt-2 text-xs text-rose-700">{imageError}</p>}
          </div>
        </div>

        <form onSubmit={(event) => void submit(event)}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">
              Country
              <input className={inputClass} required minLength={2} maxLength={80} value={country} onChange={(event) => setCountry(event.target.value)} />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Category
              <input className={inputClass} required minLength={2} maxLength={80} value={category} onChange={(event) => setCategory(event.target.value)} />
            </label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
              Poster title
              <input className={inputClass} required minLength={2} maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
              Description
              <textarea className={inputClass} required minLength={10} maxLength={500} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
            </label>
            {legacyDetails.length > 0 && (
              <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-semibold text-amber-900">Previous poster details</p>
                <p className="mt-1 text-[10px] leading-4 text-amber-800">
                  This poster uses the older free-form format. Fill in the structured fields below before saving.
                </p>
                <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-amber-900">
                  {legacyDetails.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
              </div>
            )}
            <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600">
                Role
                <input className={inputClass} required minLength={2} maxLength={120} value={details.role} onChange={(event) => setDetails((current) => ({ ...current, role: event.target.value }))} />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Age limit
                <input className={inputClass} required minLength={2} maxLength={120} value={details.age_limit} onChange={(event) => setDetails((current) => ({ ...current, age_limit: event.target.value }))} />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Salary
                <input className={inputClass} required minLength={2} maxLength={120} value={details.salary} onChange={(event) => setDetails((current) => ({ ...current, salary: event.target.value }))} />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Food & accommodation
                <select
                  className={inputClass}
                  value={details.accommodation_food}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "Provided" || value === "Not provided") {
                      setDetails((current) => ({ ...current, accommodation_food: value }));
                    }
                  }}
                >
                  <option>Provided</option>
                  <option>Not provided</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Duty
                <input className={inputClass} required minLength={2} maxLength={120} value={details.duty} onChange={(event) => setDetails((current) => ({ ...current, duty: event.target.value }))} />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Processing time
                <input className={inputClass} required minLength={2} maxLength={120} value={details.processing_time} onChange={(event) => setDetails((current) => ({ ...current, processing_time: event.target.value }))} />
              </label>
            </div>
            <label className="text-xs font-semibold text-slate-600">
              Display order
              <input className={inputClass} type="number" min="0" max="10000" required value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} />
            </label>
          </div>

          <fieldset className="mt-5 rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-xs font-semibold text-slate-700">Poster theme</legend>
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={themeEnabled}
                disabled={poster?.theme_source === "manual"}
                onChange={(event) => setThemeEnabled(event.target.checked)}
              />
              Set custom theme colors
            </label>
            {themeEnabled && (
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {(["primary", "background", "text"] as const).map((key) => (
                  <label key={key} className="text-[10px] font-semibold capitalize text-slate-600">
                    {key}
                    <input
                      className="mt-1.5 h-10 w-full cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                      type="color"
                      value={theme[key]}
                      onChange={(event) => updateTheme(key, event.target.value.toUpperCase())}
                    />
                  </label>
                ))}
              </div>
            )}
            <p className="mt-2 text-[10px] text-slate-500">
              {poster?.theme_source === "manual"
                ? "A custom theme is already active; adjust its colors above."
                : "With custom colors off, the image determines the theme when the poster is created or replaced."}
            </p>
          </fieldset>

          {error && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}</p>}
          <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50" disabled={saving} onClick={onClose}>Cancel</button>
            <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-purple-800 disabled:opacity-60" disabled={saving}>
              {saving && <LoaderCircle size={15} className="animate-spin" />}
              {saving ? "Saving…" : poster ? "Save changes" : "Create poster"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

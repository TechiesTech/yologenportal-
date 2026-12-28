import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Job, JobInput, JobStatus } from "../../shared/types";

const fields = [
  ["name", "Job title", true],
  ["category", "Category", true],
  ["country", "Country", true],
  ["location", "Location", true],
  ["salary", "Salary", true],
  ["currency", "Currency", true],
  ["sourcing_partner", "Sourcing partner", true],
  ["experience", "Experience", true],
  ["qualification", "Qualification", true],
  ["food_accommodation", "Food & accommodation", false],
  ["visa_support", "Visa / travel support", false],
  ["arranged_by", "Arranged by", false],
  ["benefits", "Benefits", false],
  ["preference", "Preference", false],
  ["age_limit", "Age limit", false],
] as const;

type Values = Record<string, string>;

const currencyCountries = new Intl.DisplayNames(["en"], { type: "region" });
const currencyCodes = Intl.supportedValuesOf("currency");
const currencyCountryOverrides: Record<string, string> = {
  ANG: "Netherlands Antilles",
  EUR: "Euro Area",
  XAF: "Central African States",
  XCD: "Eastern Caribbean",
  XCG: "Curaçao and Sint Maarten",
  XDR: "International",
  XOF: "West African States",
  XPF: "French Pacific Territories",
  XSU: "International",
};

function currencyLabel(code: string): string {
  const regionCode = code.slice(0, 2);
  const country = currencyCountryOverrides[code] ?? currencyCountries.of(regionCode);
  return `${code} - ${country && country !== regionCode ? country : "International"}`;
}

function initialValues(job?: Job): Values {
  return {
    name: job?.name ?? "",
    category: job?.category ?? "",
    country: job?.country ?? "",
    location: job?.location ?? "",
    salary: job?.salary ?? "",
    currency: job?.currency ?? "USD",
    sourcing_partner: job?.sourcing_partner ?? "",
    experience: job?.experience ?? "",
    qualification: job?.qualification ?? "",
    food_accommodation: job?.food_accommodation ?? "",
    visa_support: job?.visa_support ?? "",
    arranged_by: job?.arranged_by ?? "",
    benefits: job?.benefits ?? "",
    preference: job?.preference ?? "",
    age_limit: job?.age_limit ?? "",
    vacancy: String(job?.vacancy ?? 1),
    remaining: job?.remaining === undefined ? "" : String(job.remaining),
    status: job?.status ?? "Open",
    gender: job?.gender ?? "",
    deadline: job?.deadline?.slice(0, 10) ?? "",
  };
}

const inputClass = "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-100";

function FieldRequirement({ required }: { required: boolean }) {
  return <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${required ? "bg-purple-50 text-purple-700" : "bg-slate-100 text-slate-500"}`}>{required ? "Required" : "Optional"}</span>;
}

interface Props {
  job?: Job;
  partners: string[];
  onClose: () => void;
  onSave: (data: JobInput) => Promise<void>;
}

export default function JobEditor({ job, partners, onClose, onSave }: Props) {
  const [values, setValues] = useState<Values>(() => initialValues(job));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  function update(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const optional = (key: string) => values[key].trim() || null;
    const payload: JobInput = {
      name: values.name.trim(),
      category: values.category.trim(),
      status: values.status as JobStatus,
      country: values.country.trim(),
      location: values.location.trim(),
      salary: values.salary.trim(),
      currency: values.currency.trim(),
      vacancy: Number(values.vacancy),
      sourcing_partner: values.sourcing_partner.trim(),
      experience: values.experience.trim(),
      qualification: values.qualification.trim(),
      deadline: optional("deadline"),
      remaining: values.remaining ? Number(values.remaining) : null,
      food_accommodation: optional("food_accommodation"),
      visa_support: optional("visa_support"),
      arranged_by: optional("arranged_by"),
      benefits: optional("benefits"),
      preference: optional("preference"),
      age_limit: optional("age_limit"),
      gender: values.gender ? values.gender as JobInput["gender"] : null,
    };
    try {
      await onSave(payload);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this job");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="job-modal-title">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div><p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">{job ? `JOB DETAILS · ${job.job_id}` : "NEW OPPORTUNITY"}</p><h2 className="font-serif text-2xl text-slate-900">{job ? "Edit job listing" : "Create a job listing"}</h2><p className="mt-1 text-[10px] text-slate-500">Job ID and date added are generated automatically.</p></div>
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" type="button" aria-label="Close" onClick={onClose}><X size={19} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
            {fields.map(([key, label, required]) => (
              <label className={`block text-xs font-semibold text-slate-600 ${key === "name" ? "sm:col-span-2" : ""}`} key={key}>
                <span className="flex items-center justify-between gap-2">{label}<FieldRequirement required={required} /></span>
                {key === "currency" ?
                  <select className={inputClass} required value={values[key]} onChange={(event) => update(key, event.target.value)}>
                    <option value="">Select a currency</option>
                    {values[key] && !currencyCodes.includes(values[key]) && <option value={values[key]}>{currencyLabel(values[key])}</option>}
                    {currencyCodes.map((code) => <option key={code} value={code}>{currencyLabel(code)}</option>)}
                  </select> :
                  <input className={inputClass} required={required} maxLength={key === "benefits" || key === "preference" ? 500 : 150} list={key === "sourcing_partner" ? "sourcing-partners" : undefined} value={values[key]} onChange={(event) => update(key, event.target.value)} />}
                {key === "sourcing_partner" && <datalist id="sourcing-partners">{partners.map((partner) => <option key={partner} value={partner} />)}</datalist>}
              </label>
            ))}
            <label className="block text-xs font-semibold text-slate-600"><span className="flex items-center justify-between gap-2">Vacancies<FieldRequirement required /></span><input className={inputClass} type="number" min="1" max="10000" required value={values.vacancy} onChange={(event) => update("vacancy", event.target.value)} /></label>
            <label className="block text-xs font-semibold text-slate-600"><span className="flex items-center justify-between gap-2">Remaining vacancies<FieldRequirement required={false} /></span><input className={inputClass} type="number" min="0" max={values.vacancy} value={values.remaining} onChange={(event) => update("remaining", event.target.value)} /></label>
            <label className="block text-xs font-semibold text-slate-600"><span className="flex items-center justify-between gap-2">Status<FieldRequirement required /></span><select className={inputClass} value={values.status} onChange={(event) => update("status", event.target.value)}>{(["Open", "On Hold", "Closed"] satisfies JobStatus[]).map((status) => <option key={status}>{status}</option>)}</select></label>
            <label className="block text-xs font-semibold text-slate-600"><span className="flex items-center justify-between gap-2">Gender requirement<FieldRequirement required={false} /></span><select className={inputClass} value={values.gender} onChange={(event) => update("gender", event.target.value)}><option value="">Not specified</option><option>Any</option><option>Female</option><option>Male</option></select></label>
            <label className="block text-xs font-semibold text-slate-600"><span className="flex items-center justify-between gap-2">Application deadline<FieldRequirement required={false} /></span><input className={inputClass} type="date" value={values.deadline} onChange={(event) => update("deadline", event.target.value)} /></label>
          </div>
          {error && <p className="mt-4 text-sm text-rose-700">{error}</p>}
          <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50" onClick={onClose}>Cancel</button>
            <button type="submit" className="rounded-lg bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-purple-800 disabled:opacity-60" disabled={saving}>{saving ? "Saving…" : job ? "Save changes" : "Publish listing"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

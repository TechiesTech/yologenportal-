import type {
  Candidate,
  CandidateDetailsInput,
  CandidateDocumentReviewInput,
  CandidateDocumentType,
  CandidateFilterOptions,
  CandidateFilters,
  CandidateIntakeInput,
  CandidateOverview,
  CandidateSummary,
  CandidateStageInput,
  EmployeeOverviewItem,
  EmployeeRole,
  EmployeeStatus,
  Employee,
  ImportReport,
  ImportPreview,
  Job,
  JobFilterOptions,
  JobInput,
  JobOverview,
  JobStatus,
  PageResult,
  Profile,
} from "../types";

const API_URL = (
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV ? "" : "http://localhost:8000")
).replace(/\/$/, "");
const TOKEN_KEY = "yolo_access_token";

export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token: string) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = tokenStore.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body instanceof URLSearchParams) {
    headers.set("Content-Type", "application/x-www-form-urlencoded");
  } else if (init.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep the HTTP status message when the server did not return JSON.
    }
    if (response.status === 401) tokenStore.clear();
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function queryString(values: object): string {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (
      (typeof value === "string" && value !== "") ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const token = tokenStore.get();
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    throw new Error(`Download failed (${response.status})`);
  }
  const disposition = response.headers.get("Content-Disposition");
  const blob = await response.blob();
  const extension = blob.type === "application/pdf"
    ? ".pdf"
    : blob.type === "image/jpeg"
      ? ".jpg"
      : blob.type === "image/png"
        ? ".png"
        : "";
  const fallback = extension && !/\.[a-z0-9]{2,5}$/i.test(fallbackName)
    ? `${fallbackName}${extension}`
    : fallbackName;
  const name = disposition?.match(/filename="?([^";]+)"?/i)?.[1] ?? fallback;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const api = {
  login: (username: string, password: string) => {
    const form = new URLSearchParams({ username, password });
    return request<{ access_token: string; token_type: string; role: string }>(
      "/api/auth/login",
      { method: "POST", body: form },
    );
  },
  register: (data: {
    name: string;
    email: string;
    mobile: string;
    password: string;
  }) =>
    request<{ message: string }>("/api/auth/register-request", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  me: () => request<Profile>("/api/auth/me"),
  changePassword: (current_password: string, new_password: string) =>
    request<{ message: string }>("/api/auth/change-password", {
      method: "PATCH",
      body: JSON.stringify({ current_password, new_password }),
    }),
  forgotPassword: (username: string) =>
    request<{ message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ username }),
    }),
  resetPassword: (username: string, otp: string, new_password: string) =>
    request<{ message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ username, otp, new_password }),
    }),
  jobs: (filters: {
    status?: string;
    source?: string;
    country?: string;
    category?: string;
    search?: string;
    from_date?: string;
    to_date?: string;
    page?: number;
    limit?: number;
  }) =>
    request<PageResult<Job>>(`/api/jobs${queryString(filters)}`),
  jobOverview: () => request<JobOverview>("/api/jobs/overview"),
  jobFilterOptions: () => request<JobFilterOptions>("/api/jobs/filter-options"),
  job: (jobId: string) => request<Job>(`/api/jobs/${encodeURIComponent(jobId)}`),
  saveJob: (data: JobInput, jobId?: string) =>
    request<{ job_id: string; action: string }>(
      jobId ? `/api/jobs/${encodeURIComponent(jobId)}` : "/api/jobs",
      { method: jobId ? "PUT" : "POST", body: JSON.stringify(data) },
    ),
  changeJobStatus: (jobId: string, status: JobStatus) =>
    request<{ job_id: string; status: JobStatus }>(
      `/api/jobs/${encodeURIComponent(jobId)}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) },
    ),
  uploadJobs: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ImportReport>("/api/jobs/upload", {
      method: "POST",
      body: form,
    });
  },
  previewJobUpload: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ImportPreview>("/api/jobs/upload/preview", {
      method: "POST",
      body: form,
    });
  },
  downloadJobs: () => downloadFile("/api/jobs/download", "jobs.xlsx"),
  downloadTemplate: () =>
    downloadFile("/api/jobs/template", "job_template.xlsx"),
  sourcingPartners: () =>
    request<Array<{ id: string; name: string }>>("/api/sourcing-partners"),
  employees: (filters: {
    status?: EmployeeStatus;
    role?: EmployeeRole;
    search?: string;
    page?: number;
    limit?: number;
  }) =>
    request<PageResult<Employee>>(
      `/api/employees${queryString(filters)}`,
    ),
  employeeOverview: () =>
    request<EmployeeOverviewItem[]>("/api/employees/overview"),
  approveEmployee: (
    id: string,
    joining_date: string,
    role: EmployeeRole,
  ) =>
    request<{ message: string; emp_id: string }>(
      `/api/employees/${encodeURIComponent(id)}/approve`,
      { method: "PATCH", body: JSON.stringify({ joining_date, role }) },
    ),
  rejectEmployee: (id: string) =>
    request<{ message: string }>(`/api/employees/${encodeURIComponent(id)}/reject`, {
      method: "PATCH",
    }),
  changeEmployeeStatus: (id: string, status: "active" | "disabled") =>
    request<{ message: string }>(
      `/api/employees/${encodeURIComponent(id)}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) },
    ),
  changeEmployeeRole: (id: string, role: "employee" | "counsellor") =>
    request<{ message: string }>(
      `/api/employees/${encodeURIComponent(id)}/role`,
      { method: "PATCH", body: JSON.stringify({ role }) },
    ),
  candidates: (filters: CandidateFilters) =>
    request<PageResult<Candidate>>(`/api/candidates${queryString(filters)}`),
  candidateOverview: () => request<CandidateOverview>("/api/candidates/overview"),
  candidateSummary: () =>
    request<CandidateSummary>("/api/candidates/summary"),
  candidateFilterOptions: () =>
    request<CandidateFilterOptions>("/api/candidates/filter-options"),
  candidate: (applicationId: string) =>
    request<Candidate>(`/api/candidates/${encodeURIComponent(applicationId)}`),
  createCandidate: (data: CandidateIntakeInput) =>
    request<{ application_id: string }>("/api/candidates", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  exportCandidates: (filters: CandidateFilters) =>
    downloadFile(
      `/api/candidates/export${queryString(filters)}`,
      "candidates.xlsx",
    ),
  assignCandidate: (applicationId: string, emp_id: string) =>
    request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/assign`,
      { method: "PATCH", body: JSON.stringify({ emp_id }) },
    ),
  updateCandidateDetails: (
    applicationId: string,
    data: CandidateDetailsInput,
  ) =>
    request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/details`,
      { method: "PATCH", body: JSON.stringify(data) },
    ),
  updateCandidateStage: (applicationId: string, data: CandidateStageInput) =>
    request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/stage`,
      { method: "PATCH", body: JSON.stringify(data) },
    ),
  uploadCandidateDocument: (
    applicationId: string,
    docType: CandidateDocumentType,
    file: File,
  ) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${docType}`,
      { method: "POST", body: form },
    );
  },
  downloadCandidateDocument: (
    applicationId: string,
    docType: CandidateDocumentType,
  ) =>
    downloadFile(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${docType}`,
      `${applicationId}_${docType}`,
    ),
  reviewCandidateDocument: (
    applicationId: string,
    docType: CandidateDocumentType,
    data: CandidateDocumentReviewInput,
  ) =>
    request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${docType}/review`,
      { method: "PATCH", body: JSON.stringify(data) },
    ),
  setCandidateFollowUp: (applicationId: string, follow_up_date: string) =>
    request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/follow-up${queryString({ follow_up_date })}`,
      { method: "PATCH" },
    ),
};

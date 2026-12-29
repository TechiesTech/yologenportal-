import { tokenStore } from "../../shared/api/client";
import type {
  Candidate,
  CandidateDetailsInput,
  CandidateDocumentReviewInput,
  CandidateDocumentType,
  CandidateFilterOptions,
  CandidateFilters,
  CandidateIntakeInput,
  CandidateOverview,
  CandidateStageInput,
  CandidateSummary,
  Employee,
  Job,
  PageResult,
} from "../../shared/types";

const API_URL = (
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV ? "" : "http://localhost:8000")
).replace(/\/$/, "");

export class ApiValidationError extends Error {
  fieldErrors: Record<string, string>;

  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.fieldErrors = fieldErrors;
  }
}

interface ErrorDetailItem {
  loc?: Array<string | number>;
  msg?: string;
}

interface ErrorBody {
  detail?: string | ErrorDetailItem[];
}

function parseErrorDetail(body: ErrorBody | null | undefined, fallback: string): string {
  if (!body) return fallback;
  if (typeof body.detail === "string" && body.detail.trim()) {
    return body.detail;
  }
  if (Array.isArray(body.detail) && body.detail.length > 0) {
    return body.detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== "body").join(".")
          : "";
        return field ? `${field}: ${item.msg ?? ""}` : (item.msg ?? "");
      })
      .filter(Boolean)
      .join(" | ");
  }
  return fallback;
}

function parseFieldErrors(body: ErrorBody | null | undefined): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  if (Array.isArray(body?.detail)) {
    body.detail.forEach((item) => {
      if (Array.isArray(item.loc)) {
        const field = item.loc.filter((part) => part !== "body").join(".");
        if (field && item.msg) fieldErrors[field] = item.msg;
      }
    });
  }
  return fieldErrors;
}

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
    let fieldErrors: Record<string, string> = {};
    try {
      const body = (await response.json()) as ErrorBody;
      message = parseErrorDetail(body, message);
      fieldErrors = parseFieldErrors(body);
    } catch {
      // Preserve HTTP status fallback when response is not JSON.
    }
    if (response.status === 401) tokenStore.clear();
    throw new ApiValidationError(message, fieldErrors);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function buildQuery(filters: object = {}): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (
      (typeof value === "string" && value !== "") ||
      typeof value === "number" ||
      (typeof value === "boolean" && value === true)
    ) {
      params.set(key, String(value));
    }
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

async function fetchBlob(path: string): Promise<{ blob: Blob; disposition: string }> {
  const token = tokenStore.get();
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as ErrorBody;
      message = parseErrorDetail(body, message);
    } catch {
      // Preserve HTTP status fallback.
    }
    if (response.status === 401) tokenStore.clear();
    throw new Error(message);
  }
  return {
    blob: await response.blob(),
    disposition: response.headers.get("Content-Disposition") || "",
  };
}

export const candidateApi = {
  async listCandidates(filters: CandidateFilters): Promise<PageResult<Candidate>> {
    return request<PageResult<Candidate>>(`/api/candidates${buildQuery(filters)}`);
  },

  async getFilterOptions(): Promise<CandidateFilterOptions> {
    return request<CandidateFilterOptions>("/api/candidates/filter-options");
  },

  async getOverview(): Promise<CandidateOverview> {
    return request<CandidateOverview>("/api/candidates/overview");
  },

  async getSummary(): Promise<CandidateSummary> {
    return request<CandidateSummary>("/api/candidates/summary");
  },

  async exportCandidates(filters: CandidateFilters): Promise<void> {
    const { blob, disposition } = await fetchBlob(
      `/api/candidates/export${buildQuery(filters)}`,
    );
    const fileName =
      disposition.match(/filename="?([^";]+)"?/i)?.[1] || "candidates.xlsx";
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async getJob(jobId: string): Promise<Job> {
    return request<Job>(`/api/jobs/${encodeURIComponent(jobId)}`);
  },

  async listOpenJobs(): Promise<PageResult<Job>> {
    return request<PageResult<Job>>("/api/jobs?status=Open&page=1&limit=100");
  },

  async listActiveEmployees(role: "employee" | "counsellor"): Promise<PageResult<Employee>> {
    return request<PageResult<Employee>>(
      `/api/employees?status=active&role=${encodeURIComponent(role)}&page=1&limit=100`,
    );
  },

  async createCandidate(payload: CandidateIntakeInput): Promise<{ application_id: string }> {
    return request<{ application_id: string }>("/api/candidates", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getCandidate(applicationId: string): Promise<Candidate> {
    return request<Candidate>(`/api/candidates/${encodeURIComponent(applicationId)}`);
  },

  async assignCounsellor(applicationId: string, empId: string): Promise<{ message: string }> {
    return request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/assign`,
      {
        method: "PATCH",
        body: JSON.stringify({ emp_id: empId }),
      },
    );
  },

  async updateDetails(
    applicationId: string,
    payload: CandidateDetailsInput,
  ): Promise<{ message: string }> {
    return request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/details`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
  },

  async changeStage(
    applicationId: string,
    payload: CandidateStageInput,
  ): Promise<{ message: string }> {
    return request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/stage`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
  },

  async setFollowUp(
    applicationId: string,
    followUpDate: string,
  ): Promise<{ message: string }> {
    return request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/follow-up?follow_up_date=${encodeURIComponent(followUpDate)}`,
      { method: "PATCH" },
    );
  },

  async uploadDocument(
    applicationId: string,
    docType: CandidateDocumentType,
    file: File,
  ): Promise<{ message: string }> {
    const form = new FormData();
    form.append("file", file);
    return request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(docType)}`,
      { method: "POST", body: form },
    );
  },

  async openDocument(
    applicationId: string,
    docType: CandidateDocumentType,
  ): Promise<void> {
    const { blob } = await fetchBlob(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(docType)}`,
    );
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  },

  async reviewDocument(
    applicationId: string,
    docType: CandidateDocumentType,
    payload: CandidateDocumentReviewInput,
  ): Promise<{ message: string }> {
    return request<{ message: string }>(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(docType)}/review`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
  },
};


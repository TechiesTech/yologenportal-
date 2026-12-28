import { tokenStore } from "../../shared/api/client";

const API_URL = (
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV ? "" : "http://localhost:8000")
).replace(/\/$/, "");

function parseErrorDetail(body, fallback) {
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
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .filter(Boolean)
      .join(" | ");
  }
  return fallback;
}

function parseFieldErrors(body) {
  const fieldErrors = {};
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

async function request(path, init = {}) {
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
    let fieldErrors = {};
    try {
      const body = await response.json();
      message = parseErrorDetail(body, message);
      fieldErrors = parseFieldErrors(body);
    } catch {
      // Preserve HTTP status fallback when response is not JSON.
    }
    if (response.status === 401) tokenStore.clear();
    const err = new Error(message);
    err.fieldErrors = fieldErrors;
    throw err;
  }
  if (response.status === 204) return undefined;
  return response.json();
}

function buildQuery(filters = {}) {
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

async function fetchBlob(path) {
  const token = tokenStore.get();
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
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
  async listCandidates(filters) {
    return request(`/api/candidates${buildQuery(filters)}`);
  },

  async getFilterOptions() {
    return request("/api/candidates/filter-options");
  },

  async getOverview() {
    return request("/api/candidates/overview");
  },

  async getSummary() {
    return request("/api/candidates/summary");
  },

  async exportCandidates(filters) {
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

  async getJob(jobId) {
    return request(`/api/jobs/${encodeURIComponent(jobId)}`);
  },

  async listOpenJobs() {
    return request("/api/jobs?status=Open&page=1&limit=100");
  },

  async listActiveEmployees(role) {
    return request(
      `/api/employees?status=active&role=${encodeURIComponent(role)}&page=1&limit=100`,
    );
  },

  async createCandidate(payload) {
    return request("/api/candidates", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getCandidate(applicationId) {
    return request(`/api/candidates/${encodeURIComponent(applicationId)}`);
  },

  async assignCounsellor(applicationId, empId) {
    return request(`/api/candidates/${encodeURIComponent(applicationId)}/assign`, {
      method: "PATCH",
      body: JSON.stringify({ emp_id: empId }),
    });
  },

  async updateDetails(applicationId, payload) {
    return request(`/api/candidates/${encodeURIComponent(applicationId)}/details`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async changeStage(applicationId, payload) {
    return request(`/api/candidates/${encodeURIComponent(applicationId)}/stage`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async setFollowUp(applicationId, followUpDate) {
    return request(
      `/api/candidates/${encodeURIComponent(applicationId)}/follow-up?follow_up_date=${encodeURIComponent(followUpDate)}`,
      { method: "PATCH" },
    );
  },

  async uploadDocument(applicationId, docType, file) {
    const form = new FormData();
    form.append("file", file);
    return request(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(docType)}`,
      { method: "POST", body: form },
    );
  },

  async openDocument(applicationId, docType) {
    const { blob } = await fetchBlob(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(docType)}`,
    );
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  },

  async reviewDocument(applicationId, docType, payload) {
    return request(
      `/api/candidates/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(docType)}/review`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
  },
};


export interface ApiErrorDetailItem {
  loc?: Array<string | number>;
  msg?: string;
}

export interface ApiErrorBody {
  detail?: string | ApiErrorDetailItem[];
}

export function parseApiErrorDetail(
  body: ApiErrorBody | null | undefined,
  fallback: string,
): string {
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

export type UserRole = "admin" | "employee" | "counsellor";
export type JobStatus = "Open" | "On Hold" | "Closed";
export type EmployeeStatus = "pending" | "active" | "rejected" | "disabled";
export type PortalPage = "overview" | "jobs" | "employees";

export interface Notice {
  message: string;
  kind: "success" | "error";
}

export interface Profile {
  id: string;
  emp_id?: string;
  name: string;
  email: string;
  mobile?: string;
  role: UserRole;
  joining_date?: string;
}

export interface Job {
  job_id: string;
  date_added?: string;
  category: string;
  name: string;
  status: JobStatus;
  country: string;
  location: string;
  client?: string;
  salary: string;
  currency: string;
  vacancy: number;
  food_accommodation?: string;
  sourcing_partner?: string;
  visa_support?: string;
  deadline?: string;
  arranged_by?: string;
  benefits?: string;
  preference?: string;
  remaining?: number;
  experience: string;
  qualification: string;
  age_limit?: string;
  gender?: "Male" | "Female" | "Any";
  source?: "manual" | "sheet";
}

export interface Employee {
  id: string;
  emp_id?: string;
  name: string;
  email: string;
  mobile?: string;
  role: Exclude<UserRole, "admin">;
  status: EmployeeStatus;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
}

export interface JobInput {
  category: string;
  name: string;
  status: JobStatus;
  country: string;
  location: string;
  client: string;
  salary: string;
  currency: string;
  vacancy: number;
  sourcing_partner: string;
  experience: string;
  qualification: string;
  date_added?: string | null;
  food_accommodation?: string | null;
  visa_support?: string | null;
  deadline?: string | null;
  arranged_by?: string | null;
  benefits?: string | null;
  preference?: string | null;
  remaining?: number | null;
  age_limit?: string | null;
  gender?: "Male" | "Female" | "Any" | null;
}

export interface ImportReport {
  added: number;
  updated: number;
  errors: Array<{ row: number; error: string }>;
}

export type UserRole = "admin" | "employee" | "counsellor";
export type JobStatus = "Open" | "On Hold" | "Closed";
export type EmployeeStatus = "pending" | "active" | "rejected" | "disabled";
export type EmployeeRole = "employee" | "counsellor";
export type PortalPage = "overview" | "jobs" | "candidates" | "employees" | "posters";
export type CandidateDocumentType =
  | "passport_front"
  | "passport_back"
  | "pan_card"
  | "aadhar_card"
  | "photo"
  | "resume"
  | "education"
  | "experience_letter"
  | "driving_licence"
  | "police_clearance"
  | "medical_report"
  | "attestation";
export type CandidateStage =
  | "New"
  | "Assigned"
  | "Profile Confirmed"
  | "Documents Pending"
  | "Documents Verified"
  | "Interview"
  | "Selected"
  | "Visa Processing"
  | "Joined"
  | "Rejected"
  | "Withdrawn";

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
  applied?: number;
  filled?: number;
  left?: number;
  experience: string;
  qualification: string;
  age_limit?: string;
  gender?: "Male" | "Female" | "Any";
  source?: "manual" | "sheet";
}

export interface PosterTheme {
  primary: string;
  background: string;
  text: string;
}

export interface Poster {
  id: string;
  country: string;
  category: string;
  title: string;
  image: string;
  description: string;
  details: PosterDetails | string[];
  theme: PosterTheme;
  theme_source: "auto" | "manual";
  is_visible: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PosterDetails {
  role: string;
  age_limit: string;
  salary: string;
  accommodation_food: "Provided" | "Not provided";
  duty: string;
  processing_time: string;
}

export interface PosterInput {
  country: string;
  category: string;
  title: string;
  description: string;
  details: PosterDetails;
  theme: PosterTheme | null;
  sort_order: number;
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

export interface CandidateReferrer {
  type: "Employee" | "Counsellor" | "Candidate" | "External" | "Social Media" | "Direct";
  referrer_id?: string;
  name?: string;
  referred_at?: string;
}

export interface CandidateDocument {
  status: "Received" | "Verified" | "Rejected";
  content_type: string;
  uploaded_by?: string;
  uploaded_at?: string;
  reason?: string | null;
  reviewed_by?: string;
}

export interface Candidate {
  application_id: string;
  job_id: string;
  job_name: string;
  name: string;
  father_name?: string;
  mobile?: string;
  email?: string;
  date_of_birth?: string;
  gender?: "Male" | "Female" | "Other";
  experience?: string;
  qualification?: string;
  referred_by?: CandidateReferrer;
  notes?: string;
  stage: CandidateStage | string;
  created_by?: { id?: string; emp_id?: string; name?: string };
  assigned_to?: { id?: string; emp_id?: string; name?: string };
  documents?: Partial<Record<CandidateDocumentType, CandidateDocument>>;
  history?: Array<{ action: string; by: string; at: string }>;
  created_at?: string;
  consent_at?: string;
  passport_number?: string;
  passport_expiry?: string;
  pan_number?: string;
  aadhar_number?: string;
  address?: string;
  current_location?: string;
  marital_status?: "Single" | "Married" | "Other";
  emergency_name?: string;
  emergency_mobile?: string;
  overseas_experience?: string;
  languages?: string;
  expected_salary?: string;
  available_from?: string;
  interview_date?: string;
  follow_up_date?: string;
}

export interface CandidateFilters {
  stage?: string;
  job_id?: string;
  country?: string;
  counsellor?: string;
  employee?: string;
  referrer?: string;
  search?: string;
  from_date?: string;
  to_date?: string;
  interview_date?: string;
  follow_up_due?: boolean;
  passport_expiring?: boolean;
  unassigned?: boolean;
  needs_reassign?: boolean;
  page?: number;
  limit?: number;
}

export interface CandidateOverview {
  total: number;
  by_stage: Array<{ _id: string; n: number }>;
  added_today: number;
  joined_this_month: number;
  follow_up_due?: number;
  upcoming_interviews?: number;
  newly_assigned?: number;
  pending_documents?: number;
  by_counsellor?: Array<{ _id: { name?: string; stage: string }; n: number }>;
  by_employee?: Array<{ _id: { name?: string; stage: string }; n: number }>;
  unassigned?: number;
  open_jobs: number;
  my_referrals?: number;
  pending_staff?: number;
}

export interface CandidateSummaryGroup {
  _id: { name?: string; stage: string };
  count: number;
}

export interface CandidateSummary {
  by_counsellor: CandidateSummaryGroup[];
  by_added_by: CandidateSummaryGroup[];
}

export interface CandidateFilterOptions {
  jobs: Array<{ job_id: string; name: string }>;
  countries: string[];
}

export interface CandidateIntakeInput {
  job_id: string;
  name: string;
  father_name?: string;
  mobile: string;
  email: string;
  date_of_birth: string;
  gender: "Male" | "Female" | "Other";
  experience: string;
  qualification: string;
  referred_by: {
    type: CandidateReferrer["type"];
    emp_id?: string;
    name?: string;
    mobile?: string;
  };
  notes?: string;
}

export interface CandidateDetailsInput {
  consent?: true;
  father_name?: string | null;
  passport_number?: string | null;
  passport_expiry?: string | null;
  pan_number?: string | null;
  aadhar_number?: string | null;
  address?: string | null;
  current_location?: string | null;
  marital_status?: "Single" | "Married" | "Other" | null;
  emergency_name?: string | null;
  emergency_mobile?: string | null;
  overseas_experience?: string | null;
  languages?: string | null;
  expected_salary?: string | null;
  available_from?: string | null;
  interview_date?: string | null;
}

export interface CandidateStageInput {
  stage: Exclude<CandidateStage, "New" | "Assigned">;
  interview_date?: string | null;
}

export interface CandidateDocumentReviewInput {
  status: "Verified" | "Rejected";
  reason?: string;
}

export interface JobOverview {
  by_status: Array<{ _id: JobStatus; count: number }>;
  open_by_country: Array<{ _id: string; count: number }>;
  vacancies: Array<{ _id: null; total: number; remaining: number }>;
  closing_in_7_days: Array<{ count: number }>;
  by_recruiter?: Array<{ _id: string | null; count: number }>;
}

export interface JobFilterOptions {
  countries: string[];
  categories: string[];
}

export interface EmployeeOverviewItem {
  role: EmployeeRole;
  status: EmployeeStatus;
  count: number;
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

export interface ImportPreview {
  headers: string[];
  missing_columns: string[];
  total_rows: number;
  preview: Array<{
    row: number;
    job_id: string | null;
    name: string;
    country: string;
    status: string;
  }>;
  errors: Array<{ row: number; error: string }>;
  error_count: number;
}

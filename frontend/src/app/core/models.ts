export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface Ref { id: number; name: string; acronym?: string | null }

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'super_admin' | 'hocsf' | 'permanent_secretary' | 'director' | 'hr_officer' | 'staff';
  role_label: string;
  employee_id: number | null;
  ministry_id: number | null;
  is_active: boolean;
  last_login_at: string | null;
  can_approve?: boolean;
  employee?: Employee | null;
  ministry?: Ref | null;
}

export interface Qualification { qualification: string; institution: string; year: number }

export interface Employee {
  id: number;
  file_no: string;
  ippis_no: string;
  title: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  full_name: string;
  gender: 'Male' | 'Female';
  date_of_birth: string;
  age: number;
  marital_status: string;
  religion: string | null;
  phone: string;
  email: string;
  nin: string;
  bvn: string | null;
  residential_address: string | null;
  permanent_address: string | null;
  state_id: number;
  lga_id: number;
  ministry_id: number;
  department_id: number | null;
  unit_id: number | null;
  cadre_id: number;
  designation_id: number;
  grade_level_id: number;
  step: number;
  date_of_first_appointment: string;
  date_of_present_appointment: string | null;
  date_of_confirmation: string | null;
  highest_qualification: string | null;
  qualifications: Qualification[] | null;
  employment_status: string;
  photo: string | null;
  photo_url: string | null;
  bank_name: string | null;
  next_of_kin_name: string | null;
  next_of_kin_relationship: string | null;
  next_of_kin_phone: string | null;
  years_in_service: number;
  retirement_date: string;
  ministry?: Ref;
  department?: Ref | null;
  unit?: Ref | null;
  cadre?: Ref;
  designation?: Ref;
  grade_level?: { id: number; level: number; name: string };
  state?: { id: number; name: string; zone?: Ref };
  lga?: Ref;
  deployments?: Deployment[];
  redeployment_requests?: RedeploymentRequest[];
  biometric?: Biometric | null;
  enroller?: Ref | null;
  qr_token?: string;
  created_at?: string;
  enrollment_status?: 'Pending' | 'Enrolled' | 'Verified';
  enrolled_at?: string | null;
  verified_at?: string | null;
  leave_requests?: LeaveRequest[];
  trainings?: { id: number; status: string; score: number | null; certificate_no: string | null; training: Training }[];
  promotions?: Promotion[];
  appraisals?: Appraisal[];
  retirement_basis?: string;
  days_left?: number;
}

export type Status = 'Pending' | 'Approved' | 'Rejected' | 'Deferred';

export interface WorkflowEvent { id: number; stage: 'submitted' | 'reviewed' | 'approved' | 'rejected' | 'letter_issued' | 'reported'; title: string; note: string | null; created_at: string; user?: Ref & { role?: string } | null }

export interface ReportingLog {
  id: number; deployment_id: number; employee_id: number; ministry_id: number; reported_at: string; method: 'QR Scan' | 'Biometric' | 'Manual';
  on_time: boolean; location: string | null; remarks: string | null; employee?: Employee; ministry?: Ref; verifier?: Ref | null;
  deployment?: Deployment;
}

export interface Deployment {
  id: number; ref_no: string; qr_token: string; employee_id: number; type: 'Deployment' | 'Re-Deployment'; category: string;
  from_ministry_id: number | null; to_ministry_id: number; to_state_id: number | null; duty_station: string | null; reason: string | null;
  effective_date: string; reporting_deadline: string | null; status: 'Pending' | 'Approved' | 'Rejected' | 'Reported';
  remarks: string | null; created_at: string; decided_at: string | null; letter_issued_at: string | null; reported_at: string | null;
  employee?: Employee; from_ministry?: Ref | null; from_department?: Ref | null; to_ministry?: Ref; to_department?: Ref | null; to_unit?: Ref | null;
  to_state?: Ref | null; requester?: Ref & { role_label?: string } | null; approver?: Ref & { role_label?: string } | null;
  events?: WorkflowEvent[]; reporting_log?: ReportingLog | null; request?: { id: number; ref_no: string; reason_category: string } | null;
}

export interface RedeploymentRequest {
  id: number; ref_no: string; qr_token: string; employee_id: number; reason_category: string; reason: string;
  status: Status; remarks: string | null; created_at: string; decided_at: string | null;
  preferred_ministry_id: number; preferred_state_id: number; current_ministry_id: number | null;
  employee?: Employee; current_ministry?: Ref | null; preferred_ministry?: Ref | null; preferred_state?: Ref | null;
  submitter?: Ref | null; approver?: Ref | null; events?: WorkflowEvent[]; deployment?: Deployment | null; deployment_id?: number | null;
}

export interface Biometric {
  id: number; employee_id: number; fingers: { finger: string; quality: number }[]; quality: number; device: string | null;
  face_url: string | null; captured_at: string; verifications: number; last_verified_at: string | null; capturer?: Ref | null;
}

export interface TrackerItem {
  kind: 'deployment' | 'redeployment' | 'request'; id: number; ref_no: string; label: string; category: string;
  employee: Employee; from: string | null; to: string | null; to_name: string | null; status: string;
  created_at: string; decided_at: string | null; approver: string | null; remarks: string | null; age_days: number;
}

export type Settings = Record<string, string>;

export interface LeaveType { id: number; name: string; days_allowed: number; color: string; is_paid?: boolean; description?: string }

export interface LeaveRequest {
  id: number; employee_id: number; leave_type_id: number; start_date: string; end_date: string; days: number;
  reason: string | null; status: Status; remarks: string | null; created_at: string;
  employee?: Employee; leave_type?: LeaveType; relief_officer?: Employee; approver?: Ref;
}

export interface Training {
  id: number; title: string; provider: string; category: string; venue: string; mode: string;
  start_date: string; end_date: string; capacity: number; cost_per_head: number; description: string | null;
  status: string; participants_count?: number;
  participants?: { id: number; status: string; score: number | null; certificate_no: string | null; employee: Employee }[];
}

export interface Promotion {
  id: number; employee_id: number; year: number; exam_score: number | null; aper_score: number | null;
  status: Status; effective_date: string | null; remarks: string | null;
  employee?: Employee; from_grade_level?: { id: number; name: string; level: number }; to_grade_level?: { id: number; name: string; level: number };
  to_designation?: Ref | null;
}

export interface Appraisal {
  id: number; employee_id: number; year: number; total_score: number; rating: string; status: string; comments: string | null;
  job_knowledge: number; quality_of_work: number; punctuality: number; initiative: number; communication: number; leadership: number;
  employee?: Employee; appraiser?: Employee;
}

export interface Circular {
  id: number; ref_no: string; title: string; body: string; category: string; priority: string; published_at: string; author?: Ref;
}

export interface Ministry extends Ref {
  sector: string | null; permanent_secretary: string | null; address: string | null; website: string | null;
  agencies_count?: number; departments_count?: number; employees_count?: number;
}

export interface Lookups {
  zones: { id: number; name: string; code: string }[];
  states: { id: number; name: string; capital: string; geopolitical_zone_id: number }[];
  ministries: Ref[];
  cadres: (Ref & { code: string })[];
  grade_levels: { id: number; level: number; name: string; category: string }[];
  designations: { id: number; name: string; cadre_id: number; grade_level: number }[];
  leave_types: LeaveType[];
  employment_statuses: string[];
  titles: string[];
  deployment_types: string[];
  deployment_categories: string[];
  request_reasons: string[];
  reporting_methods: string[];
  fingers: Record<string, string>;
}

export interface ChartPoint { label: string; value: number; color?: string; name?: string }

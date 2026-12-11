export interface Vendor {
  Category: string;
  County: string;
  Rebate: string;
  Name: string;
  City: string;
  Specialty: string;
  Website: string;
  Contact?: string;
  Tier?: string;
  Meeting?: string;
  Notes?: string;
  Owner?: string;
  Phone?: string;
  Email?: string;
  Address?: string;
  Rating?: string;
  RedFlags?: string;
  DealAngle?: string;
}

export interface CrewMember {
  County: string;
  Rebate?: string;
  Role: string;
  Name: string;
  Contact?: string;
  Phone?: string;
  Website?: string;
  Credits: string;
  Union?: string;
  Rating?: string;
  Notes?: string;
}

export interface MeetingItem {
  id: string;
  vendor_name: string;
  department: string;
  exec_host: string;
  meeting_date: string;
  meeting_time: string;
  format: string;
  status: string;
  notes: string;
}

export interface EventItem {
  id: string;
  title: string;
  county: string;
  event_type: string;
  event_date: string;
  event_time: string;
  venue: string;
  notes: string;
  rsvp_emails: string[];
}

export interface FeedItem {
  id: string;
  category: string;
  title: string;
  summary: string;
  source_label: string;
  source_url?: string;
}

export interface GazetteItem {
  id: string;
  story_code: string;
  status: string;
  category: string;
  title: string;
  angle: string;
}

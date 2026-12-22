export interface GroupPurposeOption {
  key: string;
  label: string;
  description: string;
  category: string;
  accentColor: string;
  badgeLabel: string;
  badgeBg: string;
  badgeColor: string;
  badgeBorder: string;
  is_assigned: boolean;
  assigned_group_id: number | null;
  assigned_group_name: string | null;
  assigned_group_active: boolean | null;
}

export interface GroupMemberUser {
  id: number;
  first_name: string;
  last_name: string;
  username?: string;
  email: string;
  avatar?: string | null;
  is_active: boolean;
  role?: string;
  department?: string;
}

export interface NotificationGroup {
  id: number;
  group_name: string;
  purpose: string;
  purpose_label: string;
  purpose_description: string;
  purpose_category: string;
  description: string;
  is_active: boolean;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string;
  updated_at?: string;
  user_ids: number[];
  users: GroupMemberUser[];
  member_count: number;
}

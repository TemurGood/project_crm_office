export const zoneKinds = ["reception", "kitchen", "meeting", "restroom", "server", "lounge"] as const;

export type ZoneKind = (typeof zoneKinds)[number];

export const requestStatuses = ["new", "assigned", "in_progress", "done"] as const;

export type RequestStatus = (typeof requestStatuses)[number];

export type Role = "admin" | "employee";

export type ClientRow = {
  id: string;
  name: string;
  phone: string;
  address: string;
  latitude: number;
  longitude: number;
};

export type RequestRow = {
  id: string;
  clientId: string;
  clientName: string;
  address: string;
  description: string;
  status: RequestStatus;
  assigneeId: string | null;
  assigneeName: string | null;
  dueOn: string;
};

export type PersonOption = { id: string; fullName: string };

export type PublicEmployee = {
  id: string;
  fullName: string;
  jobTitle: string;
  login: string;
  role: Role;
  deskId: string | null;
  deskLabel: string | null;
  presence: "off" | "in";
  late: boolean;
};

export type DeskChoice = {
  id: string;
  label: string;
  occupantId: string | null;
  occupantName: string | null;
};

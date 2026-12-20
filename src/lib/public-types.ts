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
  presence: "off" | "in" | "out";
  late: boolean;
};

export type PositionPlace = "office" | "city";
export type PositionSource = "simulation" | "sensor" | "phone";

export type LivePoint = {
  employeeId: string;
  name: string;
  place: PositionPlace;
  x: number | null;
  y: number | null;
  latitude: number | null;
  longitude: number | null;
  source: PositionSource;
};

export type DeskChoice = {
  id: string;
  label: string;
  occupantId: string | null;
  occupantName: string | null;
};

export type OfficeLivePerson = {
  id: string;
  name: string;
  x: number;
  y: number;
  color: string;
  spotKind: "desk" | "zone" | "none";
  deskLabel: string | null;
  computerLabel: string | null;
  zoneKind: ZoneKind | null;
  markedAt: string;
};

export type OfficeLiveZone = {
  id: string;
  kind: ZoneKind;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type OfficeLive = {
  hasImage: boolean;
  updatedAt: number;
  zones: OfficeLiveZone[];
  people: OfficeLivePerson[];
};

export type OutingReason = "lunch" | "field" | "personal";

export type CityLivePerson = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  reason: OutingReason | null;
  leftAt: string | null;
  requestName: string | null;
  inOffice: boolean;
  tracked: boolean;
  markedAt: string | null;
};

export type CityLiveRequest = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
};

export type CityLive = {
  office: { latitude: number; longitude: number };
  requests: CityLiveRequest[];
  people: CityLivePerson[];
};

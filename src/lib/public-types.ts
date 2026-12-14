export type Role = "admin" | "employee";

export type PublicEmployee = {
  id: string;
  fullName: string;
  jobTitle: string;
  login: string;
  role: Role;
  deskId: string | null;
  deskLabel: string | null;
};

export type DeskChoice = {
  id: string;
  label: string;
  occupantId: string | null;
  occupantName: string | null;
};

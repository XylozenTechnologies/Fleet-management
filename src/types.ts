export type MaintType = 'Oil change' | 'Routine service' | 'Tyres' | 'Battery' | 'Air filter' | 'Brakes' | 'Chassis' | 'Diagnostics' | 'Component' | 'Suspension' | 'Repair' | 'Other';
export const MAINT_TYPES: MaintType[] = ['Oil change', 'Routine service', 'Tyres', 'Battery', 'Air filter', 'Brakes', 'Chassis', 'Diagnostics', 'Component', 'Suspension', 'Repair', 'Other'];

export interface Fitness {
  certNo: string;
  issueDate: string;
  expiryDate: string;
  nextCheckDate: string;
  result: 'Passed' | 'Failed' | 'Pending';
}

export interface Insurance {
  insurer: string;
  policyNo: string;
  startDate: string;
  expiryDate: string;
  renewal: 'Not started' | 'In progress' | 'Renewed';
}

export interface Truck {
  id: string;
  reg: string;
  make: string;
  model: string;
  type: string;
  capacityT: number;
  odometer: number;
  odometerDate: string;
  fitness: Fitness;
  insurance: Insurance;
}

export interface Rule {
  id: string;
  truckId: string;
  type: MaintType;
  name: string;
  schedule: 'repeat' | 'once';
  /** repeating rules */
  intervalMonths?: number;
  intervalKm?: number;
  lastDate?: string;
  lastKm?: number;
  /** one-off jobs */
  dueDate?: string;
  dueKm?: number;
  /** override the fleet-wide reminder lead */
  leadDays?: number;
  leadKm?: number;
  done?: boolean;
}

export interface Attachment {
  id: string;
  name: string;
}

export interface Entry {
  id: string;
  truckId: string;
  ruleId?: string;
  type: string;
  title: string;
  date: string;
  odometer: number;
  work: string;
  remarks: string;
  cost?: number;
  attachment?: Attachment;
}

export interface Reading {
  id: string;
  truckId: string;
  km: number;
  date: string;
  by: string;
}

export interface Settings {
  leadDays: number;
  leadKm: number;
  dueDays: number;
  dueKm: number;
  staleDays: number;
  userName: string;
  email: string;
  phone: string;
}

export interface Data {
  version: 1;
  /** one-time additions of default rules to existing trucks, so they are not re-added if deleted */
  addedDefaults?: string[];
  sample: boolean;
  trucks: Truck[];
  rules: Rule[];
  history: Entry[];
  readings: Reading[];
  settings: Settings;
}

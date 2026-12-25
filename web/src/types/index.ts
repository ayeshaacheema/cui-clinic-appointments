export type Role = "student" | "staff" | "admin";

/** Resource (A): a doctor's time slot */
export type ClinicSlot = {
  id: string;
  doctor: string;
  clinic: string;
  startTime: string;
  endTime: string;
  available: boolean;
};

export type SlotPage = {
  data: ClinicSlot[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";

/** Booking (B): an appointment for one slot */
export type Appointment = {
  id: string;
  resourceId: string;
  resource: Pick<ClinicSlot, "doctor" | "clinic" | "startTime" | "endTime"> | null;
  studentName: string | null;
  reason: string;
  status: AppointmentStatus;
  createdAt: string;
};

export type NewAppointment = { resourceId: string; reason: string };

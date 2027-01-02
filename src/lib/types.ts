/** Un peluquero: su página y su panel. En la base la tabla se sigue llamando `employees`. */
export type Barbero = {
  id: string;
  slug: string;
  name: string;
  phone: string | null;
  logo_url: string | null;
  background_url: string | null;
  active: boolean;
  created_at: string;
  // Estos llegan con la migración de diciembre de 2026; sin ella no vienen y la app usa lo de siempre.
  color?: string | null;
  address?: string | null;
  instagram?: string | null;
  paused?: boolean | null;
  // Llega con supabase_diseno.sql: cómo se ve su página (lib/diseno.ts).
  diseno?: string | null;
};

export type Service = {
  id: string;
  employee_id: string;
  name: string;
  price: number;
  duration_minutes: number;
  active: boolean;
  created_at: string;
};

export type Schedule = {
  id: string;
  employee_id: string;
  day_of_week: number; // 0 = domingo .. 6 = sábado
  start_time: string; // "HH:MM:SS"
  end_time: string;
  active: boolean;
};

export type ScheduleException = {
  id: string;
  employee_id: string;
  date: string; // "YYYY-MM-DD"
  is_closed: boolean;
  start_time: string | null;
  end_time: string | null;
};

export type Appointment = {
  id: string;
  employee_id: string;
  service_id: string | null;
  recurring_id: string | null;
  client_name: string;
  client_phone: string;
  date: string;
  start_time: string;
  end_time: string;
  status: "confirmado" | "completado" | "cancelado";
  price: number | null;
  created_at: string;
  // También de esa migración: de dónde vino y, si se canceló, cuándo y quién.
  source?: "web" | "panel" | null;
  cancelled_at?: string | null;
  cancelled_by?: "cliente" | "panel" | null;
};

export type RecurringAppointment = {
  id: string;
  employee_id: string;
  service_id: string;
  client_name: string;
  client_phone: string;
  day_of_week: number;
  start_time: string;
  active: boolean;
  created_at: string;
};

export type BusySlot = { employee_id: string; date: string; start_time: string; end_time: string };

export type Plan = {
  employee_id: string;
  status: "trial" | "active" | "suspended";
  trial_ends_at: string | null;
  created_at: string;
  // Estos llegan con supabase_suscripcion.sql.
  free_forever?: boolean;
  paid_until?: string | null;
  pause_reason?: "unpaid" | "manual" | null;
};

/** Un link de pago de Mercado Pago y cómo va. Lo escribe solo el servidor. En la base la tabla es `subscriptions`. */
export type Cobro = {
  id: string;
  employee_id: string;
  status: "link" | "authorized" | "paused" | "cancelled" | "old";
  amount: number;
  card_link: string | null;
  next_charge: string | null;
  last_charge: string | null;
  failing: boolean;
  created_at: string;
};

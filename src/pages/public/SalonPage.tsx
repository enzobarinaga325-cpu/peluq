import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import type { Employee } from "@/lib/types";
import { Spinner } from "@/components/ui";
import { CancelAppointments } from "@/components/CancelAppointments";

type Salon = { id: string; name: string; logo_url: string | null };

export function SalonPage() {
  const { salonSlug } = useParams();
  const [salon, setSalon] = useState<Salon | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("salons")
      .select("id, name, logo_url")
      .eq("slug", salonSlug ?? "")
      .maybeSingle()
      .then(async ({ data }) => {
        setSalon(data);
        if (data) {
          const { data: emps } = await supabase.from("employees").select("*").eq("active", true).eq("salon_id", data.id).order("name");
          setEmployees(emps ?? []);
        }
        setLoading(false);
      });
  }, [salonSlug]);

  if (loading) return <div className="flex h-screen items-center justify-center"><Spinner /></div>;
  if (!salon) return <div className="flex h-screen items-center justify-center text-sm text-zinc-500">No encontramos esta peluquería.</div>;

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-4 px-4 py-10">
      {salon.logo_url && <img src={salon.logo_url} alt={salon.name} className="mx-auto h-20 w-20 rounded-full object-cover" />}
      <h1 className="text-center text-xl font-semibold">{salon.name}</h1>
      <p className="text-center text-sm text-zinc-500">Elegí con quién querés reservar tu turno</p>
      <div className="mt-2 flex flex-col gap-3">
        {employees.map((emp) => (
          <Link key={emp.id} to={`/${emp.slug}`} className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:shadow-md">
            <img src={emp.logo_url ?? "https://api.dicebear.com/9.x/initials/svg?seed=" + emp.name} alt={emp.name} className="h-14 w-14 rounded-full object-cover" />
            <span className="font-medium">{emp.name}</span>
          </Link>
        ))}
        {employees.length === 0 && <p className="text-center text-sm text-zinc-400">Todavía no hay peluqueros cargados.</p>}
      </div>
      <div className="mt-4 flex"><CancelAppointments /></div>
    </div>
  );
}

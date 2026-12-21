"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Ride = {
  id: string;
  driver_id: string;
  origin_name: string;
  destination_name: string;
  departs_at: string;
  seats_available: number;
  cost_per_seat: number | string;
};

export default function RidesPage() {
  const router = useRouter();
  const [rides, setRides] = useState<Ride[]>([]);
  const [userId, setUserId] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();

      if (!data.user) {
        router.replace("/login");
        return;
      }
      setUserId(data.user.id);

      const { data: rows, error } = await supabase
        .from("rides")
        .select(
          "id, driver_id, origin_name, destination_name, departs_at, seats_available, cost_per_seat"
        )
        .eq("status", "open")
        .gte("departs_at", new Date().toISOString())
        .order("departs_at", { ascending: true });

      if (error) {
        setError(error.message);
      } else {
        setRides((rows as Ride[]) ?? []);
      }
      setReady(true);
    }
    load();
  }, [router]);

  if (!ready) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Upcoming rides</h1>
        <Link
          href="/rides/new"
          className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white"
        >
          Post a ride
        </Link>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {rides.length === 0 && !error && (
        <p className="mt-6 text-gray-600">No upcoming rides yet.</p>
      )}

      <ul className="mt-6 space-y-3">
        {rides.map((ride) => (
          <li key={ride.id} className="rounded-xl bg-white p-4 shadow">
            <p className="font-semibold text-gray-900">
              {ride.origin_name} → {ride.destination_name}
            </p>
            <p className="mt-1 text-sm text-gray-600">
              {new Date(ride.departs_at).toLocaleString("en-KE", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            <p className="mt-1 text-sm text-gray-600">
              {ride.seats_available} seat(s) left · KES {Number(ride.cost_per_seat)} per seat
            </p>
            {ride.driver_id === userId && (
              <p className="mt-2 text-xs font-medium text-blue-600">Your ride</p>
            )}
          </li>
        ))}
      </ul>

      <p className="mt-6 text-sm">
        <Link href="/dashboard" className="text-blue-600 underline">
          Back to dashboard
        </Link>
      </p>
    </main>
  );
}
"use client";

import { useCallback, useEffect, useState } from "react";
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
  status: string;
};

type Person = { id: string; full_name: string; phone: string | null };

export default function RidesPage() {
  const router = useRouter();
  const [rides, setRides] = useState<Ride[]>([]);
  const [myRequests, setMyRequests] = useState<Record<string, string>>({});
  const [drivers, setDrivers] = useState<Record<string, Person>>({});
  const [userId, setUserId] = useState("");
  const [ready, setReady] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();

    if (!data.user) {
      router.replace("/login");
      return;
    }
    setUserId(data.user.id);

    const { data: rows, error: ridesError } = await supabase
      .from("rides")
      .select(
        "id, driver_id, origin_name, destination_name, departs_at, seats_available, cost_per_seat, status"
      )
      .in("status", ["open", "full"])
      .gte("departs_at", new Date().toISOString())
      .order("departs_at", { ascending: true });

    if (ridesError) {
      setError(ridesError.message);
      setReady(true);
      return;
    }
    const rideList = (rows as Ride[]) ?? [];
    setRides(rideList);

    const { data: reqs } = await supabase
      .from("ride_requests")
      .select("ride_id, status")
      .eq("passenger_id", data.user.id);

    const statusByRide: Record<string, string> = {};
    (reqs ?? []).forEach((r) => {
      statusByRide[r.ride_id] = r.status;
    });
    setMyRequests(statusByRide);

    const driverIds = Array.from(
      new Set(
        rideList
          .filter((r) => statusByRide[r.id] === "accepted")
          .map((r) => r.driver_id)
      )
    );
    if (driverIds.length > 0) {
      const { data: people } = await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .in("id", driverIds);
      const byId: Record<string, Person> = {};
      (people ?? []).forEach((p) => {
        byId[p.id] = p as Person;
      });
      setDrivers(byId);
    }

    setReady(true);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function requestSeat(rideId: string) {
    setError("");
    setBusyId(rideId);
    const supabase = createClient();
    const { error } = await supabase
      .from("ride_requests")
      .insert({ ride_id: rideId, passenger_id: userId });
    setBusyId("");

    if (error) {
      setError(
        error.code === "23505"
          ? "You already requested this ride."
          : error.message
      );
    } else {
      await load();
    }
  }

  if (!ready) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-gray-900">Upcoming rides</h1>
        <div className="flex gap-2">
          <Link
            href="/requests"
            className="rounded border border-gray-800 px-3 py-2 text-sm text-gray-800"
          >
            Ride requests
          </Link>
          <Link
            href="/rides/new"
            className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white"
          >
            Post a ride
          </Link>
        </div>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {rides.length === 0 && !error && (
        <p className="mt-6 text-gray-600">No upcoming rides yet.</p>
      )}

      <ul className="mt-6 space-y-3">
        {rides.map((ride) => {
          const status = myRequests[ride.id];
          const driver = drivers[ride.driver_id];

          return (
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
                {ride.seats_available} seat(s) left · KES{" "}
                {Number(ride.cost_per_seat)} per seat
              </p>

              {ride.driver_id === userId ? (
                <p className="mt-2 text-xs font-medium text-blue-600">
                  Your ride
                </p>
              ) : status === "accepted" ? (
                <p className="mt-2 text-sm font-medium text-green-700">
                  Accepted! Driver: {driver?.full_name || "your driver"}
                  {driver?.phone ? ` · ${driver.phone}` : ""}
                </p>
              ) : status === "pending" ? (
                <p className="mt-2 text-sm text-gray-600">
                  Request sent. Waiting for the driver.
                </p>
              ) : status === "declined" ? (
                <p className="mt-2 text-sm text-red-600">
                  The driver declined your request.
                </p>
              ) : status === "cancelled" ? (
                <p className="mt-2 text-sm text-gray-600">
                  You cancelled your request.
                </p>
              ) : ride.seats_available > 0 ? (
                <button
                  onClick={() => requestSeat(ride.id)}
                  disabled={busyId === ride.id}
                  className="mt-3 rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {busyId === ride.id ? "Requesting..." : "Request seat"}
                </button>
              ) : (
                <p className="mt-2 text-sm text-gray-600">This ride is full.</p>
              )}
            </li>
          );
        })}
      </ul>

      <p className="mt-6 text-sm">
        <Link href="/dashboard" className="text-blue-600 underline">
          Back to dashboard
        </Link>
      </p>
    </main>
  );
}
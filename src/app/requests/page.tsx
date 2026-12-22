"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type RideInfo = {
  id: string;
  origin_name: string;
  destination_name: string;
  departs_at: string;
  seats_available: number;
};

type RequestRow = {
  id: string;
  ride_id: string;
  passenger_id: string;
  status: string;
};

type Person = { id: string; full_name: string; phone: string | null };

export default function RequestsPage() {
  const router = useRouter();
  const [rides, setRides] = useState<RideInfo[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [people, setPeople] = useState<Record<string, Person>>({});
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

    const { data: myRides } = await supabase
      .from("rides")
      .select("id, origin_name, destination_name, departs_at, seats_available")
      .eq("driver_id", data.user.id)
      .in("status", ["open", "full"])
      .order("departs_at", { ascending: true });

    const rideList = (myRides as RideInfo[]) ?? [];
    setRides(rideList);

    if (rideList.length === 0) {
      setRequests([]);
      setReady(true);
      return;
    }

    const { data: reqs } = await supabase
      .from("ride_requests")
      .select("id, ride_id, passenger_id, status")
      .in(
        "ride_id",
        rideList.map((r) => r.id)
      )
      .order("created_at", { ascending: false });

    const reqList = (reqs as RequestRow[]) ?? [];
    setRequests(reqList);

    const passengerIds = Array.from(new Set(reqList.map((r) => r.passenger_id)));
    if (passengerIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .in("id", passengerIds);
      const byId: Record<string, Person> = {};
      (profiles ?? []).forEach((p) => {
        byId[p.id] = p as Person;
      });
      setPeople(byId);
    }

    setReady(true);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function respond(requestId: string, status: "accepted" | "declined") {
    setError("");
    setBusyId(requestId);
    const supabase = createClient();
    const { error } = await supabase
      .from("ride_requests")
      .update({ status })
      .eq("id", requestId);
    setBusyId("");

    if (error) {
      setError(error.message);
    } else {
      await load();
    }
  }

  async function completeRide(rideId: string) {
    if (!window.confirm("Mark this ride as completed?")) return;

    setError("");
    setBusyId(rideId);
    const supabase = createClient();
    const { error } = await supabase
      .from("rides")
      .update({ status: "completed" })
      .eq("id", rideId);
    setBusyId("");

    if (error) {
      setError(error.message);
    } else {
      await load();
    }
  }

  if (!ready) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold text-gray-900">Ride requests</h1>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {rides.length === 0 && (
        <p className="mt-6 text-gray-600">
          You have no upcoming rides. Post a ride to receive requests.
        </p>
      )}

      {rides.map((ride) => {
        const rideRequests = requests.filter((r) => r.ride_id === ride.id);

        return (
          <section key={ride.id} className="mt-6 rounded-xl bg-white p-4 shadow">
            <p className="font-semibold text-gray-900">
              {ride.origin_name} → {ride.destination_name}
            </p>
            <p className="mt-1 text-sm text-gray-600">
              {new Date(ride.departs_at).toLocaleString("en-KE", {
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              · {ride.seats_available} seat(s) left
            </p>

            {rideRequests.length === 0 && (
              <p className="mt-3 text-sm text-gray-600">No requests yet.</p>
            )}

            <ul className="mt-3 space-y-2">
              {rideRequests.map((req) => {
                const person = people[req.passenger_id];
                return (
                  <li
                    key={req.id}
                    className="flex items-center justify-between gap-2 rounded border border-gray-200 p-3"
                  >
                    <div className="text-sm text-gray-900">
                      <p className="font-medium">
                        {person?.full_name || "Student"}
                      </p>
                      {person?.phone && (
                        <p className="text-gray-600">{person.phone}</p>
                      )}
                      {req.status !== "pending" && (
                        <p className="mt-1 text-xs capitalize text-gray-500">
                          {req.status}
                        </p>
                      )}
                    </div>

                    {req.status === "pending" && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => respond(req.id, "accepted")}
                          disabled={busyId === req.id}
                          className="rounded bg-green-600 px-3 py-1 text-sm text-white disabled:opacity-50"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => respond(req.id, "declined")}
                          disabled={busyId === req.id}
                          className="rounded bg-gray-700 px-3 py-1 text-sm text-white disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <button
              onClick={() => completeRide(ride.id)}
              disabled={busyId === ride.id}
              className="mt-4 w-full rounded border border-gray-800 px-3 py-2 text-sm font-medium text-gray-800 disabled:opacity-50"
            >
              Mark ride as completed
            </button>
          </section>
        );
      })}

      <p className="mt-6 text-sm">
        <Link href="/rides" className="text-blue-600 underline">
          Back to rides
        </Link>
      </p>
    </main>
  );
}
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
};

type Person = { id: string; full_name: string };

function RateForm({
  rideId,
  raterId,
  person,
  onDone,
}: {
  rideId: string;
  raterId: string;
  person: Person;
  onDone: () => void;
}) {
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    const supabase = createClient();
    const { error } = await supabase.from("ratings").insert({
      ride_id: rideId,
      rater_id: raterId,
      ratee_id: person.id,
      score,
      comment: comment.trim() || null,
    });
    setSaving(false);

    if (error) {
      setError(
        error.code === "23505"
          ? "You already rated this person for this ride."
          : error.message
      );
    } else {
      onDone();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 space-y-2 rounded border border-gray-200 p-3"
    >
      <p className="text-sm font-medium text-gray-900">Rate {person.full_name}</p>

      <select
        value={score}
        onChange={(e) => setScore(Number(e.target.value))}
        className="w-full rounded border border-gray-300 p-2 text-sm text-gray-900"
      >
        <option value={5}>5 - Excellent</option>
        <option value={4}>4 - Good</option>
        <option value={3}>3 - Okay</option>
        <option value={2}>2 - Poor</option>
        <option value={1}>1 - Bad</option>
      </select>

      <input
        type="text"
        placeholder="Comment (optional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        className="w-full rounded border border-gray-300 p-2 text-sm text-gray-900"
      />

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {saving ? "Saving..." : "Submit rating"}
      </button>
    </form>
  );
}

export default function TripsPage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [rides, setRides] = useState<Ride[]>([]);
  const [targets, setTargets] = useState<Record<string, Person[]>>({});
  const [rated, setRated] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();

    if (!data.user) {
      router.replace("/login");
      return;
    }
    const uid = data.user.id;
    setUserId(uid);

    const { data: rows, error: ridesError } = await supabase
      .from("rides")
      .select("id, driver_id, origin_name, destination_name, departs_at")
      .eq("status", "completed")
      .order("departs_at", { ascending: false });

    if (ridesError) {
      setError(ridesError.message);
      setReady(true);
      return;
    }

    const { data: myAccepted } = await supabase
      .from("ride_requests")
      .select("ride_id")
      .eq("passenger_id", uid)
      .eq("status", "accepted");

    const acceptedIds = new Set((myAccepted ?? []).map((r) => r.ride_id));
    const myRides = ((rows as Ride[]) ?? []).filter(
      (r) => r.driver_id === uid || acceptedIds.has(r.id)
    );
    setRides(myRides);

    const driverRideIds = myRides.filter((r) => r.driver_id === uid).map((r) => r.id);

    let passengerRows: { ride_id: string; passenger_id: string }[] = [];
    if (driverRideIds.length > 0) {
      const { data: reqs } = await supabase
        .from("ride_requests")
        .select("ride_id, passenger_id")
        .in("ride_id", driverRideIds)
        .eq("status", "accepted");
      passengerRows = reqs ?? [];
    }

    const personIds = new Set<string>();
    passengerRows.forEach((p) => personIds.add(p.passenger_id));
    myRides
      .filter((r) => r.driver_id !== uid)
      .forEach((r) => personIds.add(r.driver_id));

    const names: Record<string, string> = {};
    if (personIds.size > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", Array.from(personIds));
      (profiles ?? []).forEach((p) => {
        names[p.id] = p.full_name || "Student";
      });
    }

    const byRide: Record<string, Person[]> = {};
    myRides.forEach((ride) => {
      if (ride.driver_id === uid) {
        byRide[ride.id] = passengerRows
          .filter((p) => p.ride_id === ride.id)
          .map((p) => ({
            id: p.passenger_id,
            full_name: names[p.passenger_id] ?? "Student",
          }));
      } else {
        byRide[ride.id] = [
          {
            id: ride.driver_id,
            full_name: names[ride.driver_id] ?? "Driver",
          },
        ];
      }
    });
    setTargets(byRide);

    const { data: mine } = await supabase
      .from("ratings")
      .select("ride_id, ratee_id, score")
      .eq("rater_id", uid);

    const ratedMap: Record<string, number> = {};
    (mine ?? []).forEach((r) => {
      ratedMap[`${r.ride_id}:${r.ratee_id}`] = r.score;
    });
    setRated(ratedMap);

    setReady(true);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  if (!ready) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold text-gray-900">My trips</h1>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {rides.length === 0 && !error && (
        <p className="mt-6 text-gray-600">
          No completed trips yet. After a driver marks a ride as completed, it
          shows up here so you can rate each other.
        </p>
      )}

      <ul className="mt-6 space-y-4">
        {rides.map((ride) => (
          <li key={ride.id} className="rounded-xl bg-white p-4 shadow">
            <p className="font-semibold text-gray-900">
              {ride.origin_name} → {ride.destination_name}
            </p>
            <p className="mt-1 text-sm text-gray-600">
              {new Date(ride.departs_at).toLocaleString("en-KE", {
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              · {ride.driver_id === userId ? "You drove" : "You rode"}
            </p>

            {(targets[ride.id] ?? []).length === 0 && (
              <p className="mt-3 text-sm text-gray-600">
                No passengers to rate on this trip.
              </p>
            )}

            {(targets[ride.id] ?? []).map((person) => {
              const key = `${ride.id}:${person.id}`;
              const score = rated[key];

              return score ? (
                <p key={key} className="mt-3 text-sm text-green-700">
                  You rated {person.full_name}: {score} / 5
                </p>
              ) : (
                <RateForm
                  key={key}
                  rideId={ride.id}
                  raterId={userId}
                  person={person}
                  onDone={load}
                />
              );
            })}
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
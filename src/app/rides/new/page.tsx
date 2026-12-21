"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function NewRidePage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [isDriver, setIsDriver] = useState(false);
  const [ready, setReady] = useState(false);
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [departsAt, setDepartsAt] = useState("");
  const [seats, setSeats] = useState(3);
  const [cost, setCost] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();

      if (!data.user) {
        router.replace("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      setUserId(data.user.id);
      setIsDriver(profile?.role === "driver" || profile?.role === "both");
      setReady(true);
    }
    load();
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const when = new Date(departsAt);
    if (Number.isNaN(when.getTime()) || when.getTime() < Date.now()) {
      setError("Please choose a departure time in the future.");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("rides").insert({
      driver_id: userId,
      origin_name: origin.trim(),
      destination_name: destination.trim(),
      departs_at: when.toISOString(),
      seats_total: seats,
      seats_available: seats,
      cost_per_seat: cost,
    });
    setSaving(false);

    if (error) {
      setError(error.message);
    } else {
      router.push("/rides");
    }
  }

  if (!ready) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  if (!isDriver) {
    return (
      <main className="mx-auto max-w-sm p-6">
        <h1 className="text-xl font-bold text-gray-900">Drivers only</h1>
        <p className="mt-2 text-gray-600">
          Set your role to Driver or Both in your profile to post rides.
        </p>
        <Link href="/profile" className="mt-4 inline-block text-blue-600 underline">
          Go to profile
        </Link>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 shadow"
      >
        <h1 className="text-2xl font-bold text-gray-900">Post a ride</h1>

        <label className="block text-sm text-gray-700">
          From
          <input
            type="text"
            required
            placeholder="e.g. Rongai"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          />
        </label>

        <label className="block text-sm text-gray-700">
          To
          <input
            type="text"
            required
            placeholder="e.g. Strathmore University"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          />
        </label>

        <label className="block text-sm text-gray-700">
          Departure time
          <input
            type="datetime-local"
            required
            value={departsAt}
            onChange={(e) => setDepartsAt(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          />
        </label>

        <label className="block text-sm text-gray-700">
          Seats available
          <input
            type="number"
            required
            min={1}
            max={8}
            value={seats}
            onChange={(e) => setSeats(Number(e.target.value))}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          />
        </label>

        <label className="block text-sm text-gray-700">
          Cost per seat (KES)
          <input
            type="number"
            required
            min={0}
            step="10"
            value={cost}
            onChange={(e) => setCost(Number(e.target.value))}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded bg-blue-600 p-2 font-medium text-white disabled:opacity-50"
        >
          {saving ? "Posting..." : "Post ride"}
        </button>

        <p className="text-center text-sm">
          <Link href="/rides" className="text-blue-600 underline">
            Back to rides
          </Link>
        </p>
      </form>
    </main>
  );
}
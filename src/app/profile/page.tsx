"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Role = "driver" | "passenger" | "both";

export default function ProfilePage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("passenger");
  const [homeArea, setHomeArea] = useState("");
  const [userId, setUserId] = useState("");
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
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
        .select("full_name, phone, role, home_area")
        .eq("id", data.user.id)
        .single();

      setUserId(data.user.id);
      setFullName(profile?.full_name ?? "");
      setPhone(profile?.phone ?? "");
      setRole((profile?.role as Role) ?? "passenger");
      setHomeArea(profile?.home_area ?? "");
      setReady(true);
    }
    load();
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        role,
        home_area: homeArea.trim() || null,
      })
      .eq("id", userId);

    setSaving(false);

    if (error) {
      setError(error.message);
    } else {
      setMessage("Profile saved.");
    }
  }

  if (!ready) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 shadow"
      >
        <h1 className="text-2xl font-bold text-gray-900">Your profile</h1>

        <label className="block text-sm text-gray-700">
          Full name
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          />
        </label>

        <label className="block text-sm text-gray-700">
          Phone number
          <input
            type="tel"
            placeholder="0712 345 678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          />
        </label>

        <label className="block text-sm text-gray-700">
          I want to
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          >
            <option value="passenger">Find rides (passenger)</option>
            <option value="driver">Offer rides (driver)</option>
            <option value="both">Both</option>
          </select>
        </label>

        <label className="block text-sm text-gray-700">
          Home area
          <input
            type="text"
            placeholder="e.g. Kilimani, Rongai, Syokimau"
            value={homeArea}
            onChange={(e) => setHomeArea(e.target.value)}
            className="mt-1 w-full rounded border border-gray-300 p-2 text-gray-900"
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {message && <p className="text-sm text-green-700">{message}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded bg-blue-600 p-2 font-medium text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save profile"}
        </button>

        <p className="text-center text-sm">
          <Link href="/dashboard" className="text-blue-600 underline">
            Back to dashboard
          </Link>
        </p>
      </form>
    </main>
  );
}
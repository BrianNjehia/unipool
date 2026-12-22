"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function DashboardPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);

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
        .select("full_name")
        .eq("id", data.user.id)
        .single();

      setName(profile?.full_name ?? "");
      setEmail(data.user.email ?? "");
      setReady(true);
    }
    load();
  }, [router]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  if (!ready) {
    return <main className="p-6 text-gray-600">Loading...</main>;
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold text-gray-900">
        Welcome{name ? `, ${name}` : ""}!
      </h1>
      <p className="mt-2 text-gray-600">Signed in as {email}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/rides"
          className="rounded bg-blue-600 px-4 py-2 text-white"
        >
          Find rides
        </Link>
        <Link
          href="/trips"
          className="rounded border border-gray-800 px-4 py-2 text-gray-800"
        >
          My trips
        </Link>
        <Link
          href="/profile"
          className="rounded border border-gray-800 px-4 py-2 text-gray-800"
        >
          Edit profile
        </Link>
        <button
          onClick={handleLogout}
          className="rounded bg-gray-800 px-4 py-2 text-white"
        >
          Log out
        </button>
      </div>
    </main>
  );
}
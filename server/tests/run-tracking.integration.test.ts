import { randomUUID } from "node:crypto";
import express from "express";
import { expect, it } from "vitest";

const databaseUrl = process.env.RUN_TRACKER_TEST_DATABASE_URL;
it.skipIf(!databaseUrl)("saves runs and walks once, assigns the proper activity type, and protects route access", async () => {
  const url = new URL(databaseUrl!);
  if (!["localhost", "127.0.0.1"].includes(url.hostname) || !url.pathname.startsWith("/laurdo_run_tracker_test_"))
    throw new Error("Use an isolated local run tracker test database.");
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = "run-tracker-test-only";
  const { initExpress } = await import("../src/loaders/express");
  const { prisma } = await import("../src/loaders/prisma");
  const server = initExpress(express()).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test address");
  const base = "http://127.0.0.1:" + address.port + "/api";
  const emails = [0, 1].map(() => "run-" + randomUUID() + "@example.invalid");
  const register = async (email: string) => {
    const csrf = await fetch(base + "/auth/csrf");
    const cookie = csrf.headers.get("set-cookie")!.split(";")[0];
    const headers = { "content-type": "application/json", "x-csrf-token": (await csrf.json()).csrfToken, cookie, "x-time-zone": "UTC" };
    const response = await fetch(base + "/auth/register", { method: "POST", headers, body: JSON.stringify({ email, password: "TestPass123!", name: "Run test" }) });
    expect(response.status).toBe(201);
    return { ...headers, cookie: cookie + "; " + response.headers.get("set-cookie")!.split(";")[0] };
  };
  try {
    const first = await register(emails[0]), second = await register(emails[1]);
    const now = Date.now() - 10000;
    const points = [0, .0001].map((longitude, i) => ({ latitude: 0, longitude, timestamp: now + i * 2000, accuracy: 5, altitude: null, speedKmh: 19, segment: 0 }));
    const input = { activeMs: 2400, maxSpeedKmh: 21.5, trackingId: randomUUID(), routePoints: points, distanceKm: .01111949, durationSeconds: 2, elapsedSeconds: 3, elevationM: null, ranAt: new Date(now).toISOString() };
    const post = (body: unknown) => fetch(base + "/runs", { method: "POST", headers: first, body: JSON.stringify(body) });
    expect((await post({ ...input, routePoints: [points[0], { ...points[1], longitude: 10 }] })).status).toBe(400);
    expect((await post({ ...input, maxSpeedKmh: 90 })).status).toBe(400);
    expect((await post({ ...input, activeMs: 5000 })).status).toBe(400);
    // A reconnect can retry an upload while the first request is still in flight.
    const uploads = await Promise.all([post(input), post(input)]);
    expect(uploads.map(response => response.status)).toEqual([201, 201]);
    const [saved, duplicate] = await Promise.all(uploads.map(response => response.json()));
    const id = saved.data.id;
    expect(duplicate.data.id).toBe(id);
    expect((await (await post(input)).json()).data.id).toBe(id);
    expect(await prisma.run.count({ where: { trackingId: input.trackingId } })).toBe(1);
    expect(await prisma.workout.count({ where: { id } })).toBe(1);
    const route = await fetch(base + "/runs/" + id + "/route", { headers: first });
    expect((await route.json()).data).toMatchObject({ routePoints: points, activeMs: 2400, maxSpeedKmh: 21.5 });
    expect((await fetch(base + "/runs/" + id + "/route", { headers: second })).status).toBe(404);
    const report = await (await fetch(base + "/reports/progress", { headers: first })).json();
    expect(report.data.runSummary.entries).toMatchObject([{ id, hasRoute: true }]);
    expect(report.data.runSummary.entries).toHaveLength(1);
    const planId = randomUUID();
    const planBody = { sessions: [{ id: planId, title: "5K run", scheduledAt: new Date(now).toISOString(), distanceKm: 5 }] };
    const addPlan = () => fetch(base + "/workouts/run-plans", { method: "POST", headers: first, body: JSON.stringify(planBody) });
    expect((await addPlan()).status).toBe(201);
    expect((await addPlan()).status).toBe(201);
    expect(await prisma.workout.count({ where: { id: planId } })).toBe(1);
    const activityDetails = { title: "Morning run", description: "Easy loop", activityTag: "Easy", effort: 4, privateNotes: "Private note", gear: "Daily shoes" };
    const plannedInput = { ...input, trackingId: randomUUID(), plannedWorkoutId: planId, activityDetails };
    expect((await post({ ...plannedInput, activityDetails: { ...activityDetails, effort: 11 } })).status).toBe(400);
    expect((await fetch(base + "/runs", { method: "POST", headers: second, body: JSON.stringify(plannedInput) })).status).toBe(400);
    const plannedUpload = await post(plannedInput);
    expect(plannedUpload.status).toBe(201);
    expect((await plannedUpload.json()).data.id).toBe(planId);
    expect((await (await post(plannedInput)).json()).data.id).toBe(planId);
    expect(await prisma.workout.findUnique({ where: { id: planId } })).toMatchObject({ status: "COMPLETED" });
    expect(await prisma.run.count({ where: { id: planId } })).toBe(1);
    const details = await (await fetch(base + "/runs/" + planId + "/route", { headers: first })).json();
    expect(details.data).toMatchObject(activityDetails);
    expect((await fetch(base + "/runs/" + planId + "/route", { headers: second })).status).toBe(404);
    expect((await post({ distanceKm: 5, durationSeconds: 1800 })).status).toBe(201);

    const walkId = randomUUID();
    const addWalk = await fetch(base + "/workouts/walk-plans", {
      method: "POST", headers: first, body: JSON.stringify({ sessions: [{ ...planBody.sessions[0], id: walkId, title: "Morning walk" }] }),
    });
    expect(addWalk.status).toBe(201);
    expect(await prisma.workout.findUnique({ where: { id: walkId } })).toMatchObject({ activityType: "WALK", status: "PENDING" });
    const walkPoints = points.map((point, index) => ({ ...point, timestamp: now + index * 8000, speedKmh: 5 }));
    const walkInput = {
      ...input, plannedWorkoutId: walkId, trackingId: randomUUID(), activeMs: 8100, durationSeconds: 8,
      elapsedSeconds: 9, maxSpeedKmh: 5, routePoints: walkPoints,
      activityDetails: { title: "Morning walk", activityTag: "Brisk" },
    };
    expect((await post(walkInput)).status).toBe(400);
    const saveWalk = () => fetch(base + "/runs/walk", { method: "POST", headers: first, body: JSON.stringify(walkInput) });
    for (const response of await Promise.all([saveWalk(), saveWalk()])) {
      expect(response.status).toBe(201);
      expect((await response.json()).data.id).toBe(walkId);
    }
    expect(await prisma.workout.findUnique({ where: { id: walkId } })).toMatchObject({ activityType: "WALK", status: "COMPLETED", wasScheduled: true });
    const walk = await (await fetch(base + "/workouts/" + walkId, { headers: first })).json();
    expect(walk.data).toMatchObject({ activityType: "WALK", hasRoute: true });
    const walkRoute = await (await fetch(base + "/runs/" + walkId + "/route", { headers: first })).json();
    expect(walkRoute.data).toMatchObject({ routePoints: walkPoints, activityTag: "Brisk" });
    expect((await fetch(base + "/runs/" + walkId + "/route", { headers: second })).status).toBe(404);
    const updatedReport = await (await fetch(base + "/reports/progress", { headers: first })).json();
    expect(updatedReport.data.runSummary.entries.map((entry: { id: string }) => entry.id)).not.toContain(walkId);
    expect(updatedReport.data.otherActivitySummary.find((entry: { type: string }) => entry.type === "WALK")).toMatchObject({ count: 1, entries: [{ id: walkId }] });

    const freeWalk = await fetch(base + "/runs/walk", {
      method: "POST", headers: first,
      body: JSON.stringify({ ...walkInput, plannedWorkoutId: undefined, trackingId: randomUUID() }),
    });
    expect(freeWalk.status).toBe(201);
    const { data: freeWalkData } = await freeWalk.json();
    expect(await prisma.workout.findUnique({ where: { id: freeWalkData.id } })).toMatchObject({ activityType: "WALK", status: "COMPLETED", wasScheduled: false });
    const manualWalk = await fetch(base + "/workouts", {
      method: "POST", headers: first,
      body: JSON.stringify({ title: "Lunch walk", activityType: "WALK", status: "COMPLETED", scheduledAt: new Date(now).toISOString(), distanceKm: 2, durationSeconds: 1500, exercises: [] }),
    });
    expect(manualWalk.status).toBe(201);
    expect((await manualWalk.json()).data).toMatchObject({ activityType: "WALK", status: "COMPLETED" });

    const trackedSport = (sport: string, body: unknown) =>
      fetch(`${base}/runs/track/${sport}`, { method: "POST", headers: first, body: JSON.stringify(body) });
    const ridePoints = [0, .0003].map((longitude, index) => ({ ...points[index], longitude, speedKmh: 60 }));
    const rideInput = {
      ...input, trackingId: randomUUID(), activityVariant: "mountain", routePoints: ridePoints,
      distanceKm: .03335848, maxSpeedKmh: 60, elevationM: 12,
    };
    expect((await trackedSport("run", rideInput)).status).toBe(400);
    const ride = await trackedSport("cycling", rideInput);
    expect(ride.status).toBe(201);
    const { data: rideData } = await ride.json();
    const ridingWorkout = await (await fetch(base + "/workouts/" + rideData.id, { headers: first })).json();
    expect(ridingWorkout.data).toMatchObject({ activityType: "CYCLING", activityVariant: "mountain", maxSpeedKmh: 60, elevationM: 12, hasRoute: true });
    expect((await trackedSport("cycling", { ...input, trackingId: randomUUID(), activityVariant: "indoor" })).status).toBe(400);
    const indoor = await fetch(base + "/workouts", {
      method: "POST", headers: first,
      body: JSON.stringify({ title: "Indoor ride", activityType: "CYCLING", activityVariant: "indoor", status: "COMPLETED",
        scheduledAt: new Date(now).toISOString(), durationSeconds: 1800, exercises: [] }),
    });
    expect(indoor.status).toBe(201);
    expect((await indoor.json()).data).toMatchObject({ activityType: "CYCLING", activityVariant: "indoor", distanceKm: null });
    for (const [sport, variant] of [["HIKING", "trail"], ["SKATING", "inline"], ["SWIMMING", "open-water"], ["ROWING", "outdoor"]]) {
      const response = await trackedSport(sport.toLowerCase(), { ...walkInput, plannedWorkoutId: undefined, trackingId: randomUUID(), activityVariant: variant });
      expect(response.status).toBe(201);
      const { data: tracked } = await response.json();
      expect(await prisma.workout.findUnique({ where: { id: tracked.id } })).toMatchObject({ activityType: sport, activityVariant: variant });
    }

    expect((await fetch(base + "/runs/" + id, { method: "DELETE", headers: first })).status).toBe(204);
  } finally {
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    await prisma.$disconnect();
  }
}, 15_000);

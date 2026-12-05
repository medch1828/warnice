import { connection } from "next/server";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AiAnalysis } from "@/components/sections/ai-analysis";
import { DemoRequest } from "@/components/sections/demo-request";
import { Hero } from "@/components/sections/hero";
import { HowItWorks } from "@/components/sections/how-it-works";
import { Monitoring } from "@/components/sections/monitoring";
import { Notifications } from "@/components/sections/notifications";
import { PlatformOverview } from "@/components/sections/platform-overview";
import { RoomInformation } from "@/components/sections/room-information";
import { Stock } from "@/components/sections/stock";
import { listOpenAlerts } from "@/lib/alerts";
import { FEATURED_ROOM, getOverview } from "@/lib/overview";
import { assessBatches } from "@/lib/risk";
import { getHistory, getRoomProfile, listRooms } from "@/lib/rooms";
import { getBatch, listBatches } from "@/lib/stock";

export default async function Home() {
  await connection(); // live data: render on every request

  // Readings are simulated on demand, so load the room first; the rest can run in parallel.
  const room = await getRoomProfile(FEATURED_ROOM);
  const [overview, history, batches, rooms, alerts, risks] = await Promise.all([
    getOverview(),
    getHistory(FEATURED_ROOM, "24h"),
    listBatches(),
    listRooms(),
    listOpenAlerts(),
    assessBatches(),
  ]);
  const firstDetail = batches[0] ? await getBatch(batches[0].lotCode) : null;

  return (
    <>
      <SiteHeader />
      <main>
        <Hero initial={overview} />
        <PlatformOverview />
        <RoomInformation room={room} />
        <Monitoring initialLive={room.live} initialHistory={history} />
        <Stock initialBatches={batches} initialDetail={firstDetail} rooms={rooms} />
        <Notifications initial={alerts} />
        <AiAnalysis initial={risks} />
        <HowItWorks />
        <DemoRequest />
      </main>
      <SiteFooter />
    </>
  );
}
